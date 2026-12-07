using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Email;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Email;
using AutoVia.Integrations.Services;
using AutoVia.Integrations.Services.Email;
using AutoVia.Tests.Fakes;
using System.Net;
using System.Text.Json;

namespace AutoVia.Tests.Integrations.Email
{
    /// <summary>
    /// Testes de nova tentativa e de cabecalhos do envio pelo Resend, com o ComunicacaoService REAL
    /// (RestSharp) contra um HttpMessageHandler roteirizado. Nenhuma chamada sai da maquina.
    /// Os cenarios com 3 tentativas (cerca de 1,5 s de espera) ficam em poucos testes.
    /// Os testes de vazamento usam UM log so, dado ao provedor e ao ComunicacaoService, e conferem a excecao e o log.
    /// </summary>
    public class ResendEmailRetryTests
    {
        private const string BaseUrlResend = "https://api.resend.com";
        private const string RemetenteEmail = "nao-responda@autovia.com.br";
        private const string RemetenteNome = "AutoVia";
        private const string DestinatarioTeste = "delivered@resend.dev";
        private const string IdentificadorEnvio = "ENVIO-PROVA-0001";
        private const string ChaveDeTeste = "re_CHAVE_FICTICIA_0001";
        private const string ChaveSecreta = "re_SEGREDO_CHAVE_0002";
        private const string DestinatarioSecreto = "destinatario.secreto@exemplo.com";
        private const string NomeSecreto = "Nome Secreto Destinatario";
        private const string AssuntoSecreto = "Assunto Secreto 987";
        private const string TokenCorpoSecreto = "TOKEN-CORPO-555";
        private const string MensagemFalhaRede = "falha simulada de rede";
        private const string MensagemForaDoRoteiro = "Chamada HTTP fora do roteiro do teste.";
        private const string TipoJson = "application/json";

        /// <summary>Um passo do roteiro: status HTTP e corpo, ou falha de rede com a mensagem da excecao.</summary>
        private sealed record PassoRoteiro(HttpStatusCode Status, string Corpo, bool FalhaRede, string MensagemRede);

        /// <summary>Handler com roteiro: cada chamada consome o proximo passo. Chamada fora do roteiro falha de forma explicita e e contada.</summary>
        private sealed class HandlerRoteirizado : HttpMessageHandler
        {
            private readonly Queue<PassoRoteiro> _roteiro = new Queue<PassoRoteiro>();

            public List<HttpRequestMessage> Requisicoes { get; } = new List<HttpRequestMessage>();

            /// <summary>Corpo de cada pedido que chegou ao handler, na mesma ordem de Requisicoes (lido antes de responder).</summary>
            public List<string> CorposRecebidos { get; } = new List<string>();

            public int ChamadasForaDoRoteiro { get; private set; }

            public void Responder(HttpStatusCode status, string corpo = "{}")
            {
                _roteiro.Enqueue(new PassoRoteiro(status, corpo, false, string.Empty));
            }

            public void FalharRede()
            {
                FalharRedeComMensagem(MensagemFalhaRede);
            }

            /// <summary>Falha de rede cuja excecao leva a mensagem dada (para provar que ela nao vaza).</summary>
            public void FalharRedeComMensagem(string mensagem)
            {
                _roteiro.Enqueue(new PassoRoteiro(HttpStatusCode.OK, string.Empty, true, mensagem));
            }

            protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            {
                Requisicoes.Add(request);

                string corpoRecebido = request.Content == null ? string.Empty : await request.Content.ReadAsStringAsync(cancellationToken);
                CorposRecebidos.Add(corpoRecebido);

                if (_roteiro.Count == 0)
                {
                    ChamadasForaDoRoteiro++;
                    throw new InvalidOperationException(MensagemForaDoRoteiro);
                }

                PassoRoteiro passo = _roteiro.Dequeue();

                if (passo.FalhaRede)
                {
                    throw new HttpRequestException(passo.MensagemRede);
                }

                return new HttpResponseMessage(passo.Status)
                {
                    Content = new StringContent(passo.Corpo),
                    RequestMessage = request
                };
            }
        }

        private static ComunicacaoService CriarComunicacao(HttpMessageHandler handler, FakeLogService log)
        {
            return new ComunicacaoService(log, handler);
        }

        private static ConfiguracaoIntegracao CriarConfiguracao(string apiKey, AmbienteIntegracao ambiente = AmbienteIntegracao.SANDBOX)
        {
            Dictionary<string, IntegrationSettingValue> settings = new Dictionary<string, IntegrationSettingValue>(StringComparer.OrdinalIgnoreCase)
            {
                { ConstantsEmail.ChaveApiKey, new IntegrationSettingValue(apiKey, true) },
                { ConstantsEmail.ChaveRemetenteEmail, new IntegrationSettingValue(RemetenteEmail, false) },
                { ConstantsEmail.ChaveRemetenteNome, new IntegrationSettingValue(RemetenteNome, false) }
            };

            return new ConfiguracaoIntegracao(
                ConstantsIntegration.Email,
                "E-mail",
                ambiente,
                BaseUrlResend,
                ConstantsIntegration.TimeoutPadraoMs,
                settings);
        }

        private static EmailMensagem CriarMensagem(string destinatario, string nome, string assunto, string corpo)
        {
            return new EmailMensagem
            {
                DestinatarioEmail = destinatario,
                DestinatarioNome = nome,
                Assunto = assunto,
                CorpoTexto = corpo,
                Etiqueta = "recuperacao-senha",
                IdentificadorEnvio = IdentificadorEnvio
            };
        }

        /// <summary>Le todos os valores de um cabecalho, da mensagem e do conteudo (o RestSharp pode colocar em qualquer um dos dois).</summary>
        private static List<string> LerCabecalho(HttpRequestMessage mensagem, string nome)
        {
            List<string> valores = new List<string>();

            if (mensagem.Headers.TryGetValues(nome, out IEnumerable<string>? doRequest))
            {
                valores.AddRange(doRequest);
            }

            if (mensagem.Content != null && mensagem.Content.Headers.TryGetValues(nome, out IEnumerable<string>? doConteudo))
            {
                valores.AddRange(doConteudo);
            }

            return valores;
        }

        /// <summary>
        /// Prova do User-Agent (medido em 07/12/2026: o RestSharp acrescenta o proprio produto depois do nosso).
        /// O cabecalho tem de estar em request.Headers; o primeiro produto e o do AutoVia, uma unica vez; os demais comecam por RestSharp/.
        /// </summary>
        private static void AfirmarUserAgent(HttpRequestMessage enviada)
        {
            bool presenteNaRequisicao = enviada.Headers.TryGetValues(ConstantsEmail.CabecalhoUserAgent, out IEnumerable<string>? valoresDaRequisicao);
            Assert.True(presenteNaRequisicao, "User-Agent ausente em request.Headers");

            List<string> valores = new List<string>(valoresDaRequisicao ?? Array.Empty<string>());
            Assert.NotEmpty(valores);
            Assert.Equal(ConstantsEmail.UserAgentResend, valores[0]);

            int vezesDoAutoVia = valores.Count(valor => string.Equals(valor, ConstantsEmail.UserAgentResend, StringComparison.Ordinal));
            Assert.Equal(1, vezesDoAutoVia);

            foreach (string valor in valores)
            {
                if (!string.Equals(valor, ConstantsEmail.UserAgentResend, StringComparison.Ordinal))
                {
                    Assert.StartsWith("RestSharp/", valor);
                }
            }
        }

        /// <summary>Authorization com esquema Bearer e a chave de teste; Idempotency-Key uma unica vez, igual ao identificador do envio.</summary>
        private static void AfirmarAutorizacaoEIdempotencia(HttpRequestMessage enviada)
        {
            Assert.NotNull(enviada.Headers.Authorization);
            Assert.Equal("Bearer", enviada.Headers.Authorization.Scheme);
            Assert.Equal(ChaveDeTeste, enviada.Headers.Authorization.Parameter);

            List<string> chaves = LerCabecalho(enviada, ConstantsIntegration.CabecalhoIdempotencia);
            Assert.Equal(new List<string> { IdentificadorEnvio }, chaves);
        }

        /// <summary>Confere que nenhum dos valores aparece na excecao (mensagem e ToString) nem no log (Entries e Erros).</summary>
        private static void AfirmarSemVazamento(FakeLogService log, Exception excecao, IEnumerable<string> valores)
        {
            foreach (string valor in valores)
            {
                Assert.DoesNotContain(valor, excecao.Message);
                Assert.DoesNotContain(valor, excecao.ToString());
                Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(valor));
                Assert.DoesNotContain(log.Erros, erro => erro.Contains(valor));
            }
        }

        /// <summary>Prova que o log lido e o certo: o ComunicacaoService gravou a linha-resumo do pedido (metodo, URL sem segredo e status final).</summary>
        private static void AfirmarLinhaDoComunicacao(FakeLogService log, int statusFinal)
        {
            string trecho = "POST " + BaseUrlResend + ConstantsEmail.ResendRecursoEmails + " -> " + statusFinal + " em ";
            Assert.Contains(log.Entries, entrada => entrada.Contains(trecho));
        }

        /// <summary>Resposta de erro com segredos no corpo: a excecao tem o tipo exato, o numero de pedidos e nada sensivel na excecao nem no log.</summary>
        private static async Task AfirmarCorpoSecretoNaoVaza<TExcecao>(int statusCode) where TExcecao : Exception
        {
            string corpo = "{\"message\":\"recusado: " + ChaveSecreta + " " + DestinatarioSecreto + " " + NomeSecreto + " " + AssuntoSecreto + " " + TokenCorpoSecreto + "\"}";
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.Responder((HttpStatusCode)statusCode, corpo);
            FakeLogService log = new FakeLogService();
            using ComunicacaoService comunicacao = CriarComunicacao(handler, log);
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, log);
            EmailMensagem mensagem = CriarMensagem(DestinatarioSecreto, NomeSecreto, AssuntoSecreto, TokenCorpoSecreto);

            TExcecao excecao = await Assert.ThrowsAsync<TExcecao>(() =>
                provedor.EnviarAsync(CriarConfiguracao(ChaveSecreta, AmbienteIntegracao.PRODUCAO), mensagem, RemetenteEmail, RemetenteNome));

            Assert.Single(handler.Requisicoes);
            Assert.Equal(0, handler.ChamadasForaDoRoteiro);
            AfirmarSemVazamento(log, excecao, new[] { ChaveSecreta, DestinatarioSecreto, NomeSecreto, AssuntoSecreto, TokenCorpoSecreto });
            AfirmarLinhaDoComunicacao(log, statusCode);
        }

        [Fact]
        public async Task Envio_500_500_200_UserAgentAutorizacaoEIdempotenciaEmCadaTentativa()
        {
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.Responder(HttpStatusCode.InternalServerError);
            handler.Responder(HttpStatusCode.InternalServerError);
            handler.Responder(HttpStatusCode.OK);
            using ComunicacaoService comunicacao = CriarComunicacao(handler, new FakeLogService());
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, new FakeLogService());
            EmailMensagem mensagem = CriarMensagem(DestinatarioTeste, "Destinatario Teste", "Assunto de teste", "Corpo de teste");

            await provedor.EnviarAsync(CriarConfiguracao(ChaveDeTeste), mensagem, RemetenteEmail, RemetenteNome);

            Assert.Equal(0, handler.ChamadasForaDoRoteiro);
            Assert.Equal(3, handler.Requisicoes.Count);

            foreach (HttpRequestMessage enviada in handler.Requisicoes)
            {
                AfirmarUserAgent(enviada);
                AfirmarAutorizacaoEIdempotencia(enviada);
            }
        }

        /// <summary>Cada tentativa, nao so a primeira, leva Content-Type application/json no pedido que chega ao handler.</summary>
        [Fact]
        public async Task Envio_CadaTentativaLevaContentTypeJson()
        {
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.Responder(HttpStatusCode.InternalServerError);
            handler.Responder(HttpStatusCode.InternalServerError);
            handler.Responder(HttpStatusCode.OK);
            using ComunicacaoService comunicacao = CriarComunicacao(handler, new FakeLogService());
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, new FakeLogService());

            await provedor.EnviarAsync(CriarConfiguracao(ChaveDeTeste), CriarMensagem(DestinatarioTeste, "Destinatario Teste", "Assunto", "Corpo"), RemetenteEmail, RemetenteNome);

            Assert.Equal(3, handler.Requisicoes.Count);

            foreach (HttpRequestMessage enviada in handler.Requisicoes)
            {
                Assert.NotNull(enviada.Content);
                Assert.Equal(TipoJson, enviada.Content.Headers.ContentType?.MediaType);
            }
        }

        /// <summary>O JSON que chega pela rede traz assunto e texto com acento certo (lido com JsonDocument, nao pelo texto cru).</summary>
        [Fact]
        public async Task Envio_CorpoChegaComAcentoCorretoPelaRede()
        {
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.Responder(HttpStatusCode.OK);
            using ComunicacaoService comunicacao = CriarComunicacao(handler, new FakeLogService());
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, new FakeLogService());

            await provedor.EnviarAsync(CriarConfiguracao(ChaveDeTeste), CriarMensagem(DestinatarioTeste, "Destinatario Teste", "Redefinição de senha", "Ação concluída"), RemetenteEmail, RemetenteNome);

            Assert.Single(handler.CorposRecebidos);
            using JsonDocument documento = JsonDocument.Parse(handler.CorposRecebidos[0]);
            Assert.Equal("Redefinição de senha", documento.RootElement.GetProperty("subject").GetString());
            Assert.Equal("Ação concluída", documento.RootElement.GetProperty("text").GetString());
        }

        /// <summary>Resposta 200 com corpo vazio, ou com texto que nao e JSON, e sucesso: um pedido e nenhuma excecao.</summary>
        [Theory]
        [InlineData("")]
        [InlineData("texto qualquer, nao e JSON")]
        public async Task Sucesso_200ComCorpoVazioOuQueNaoEJson_NaoLanca(string corpo)
        {
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.Responder(HttpStatusCode.OK, corpo);
            using ComunicacaoService comunicacao = CriarComunicacao(handler, new FakeLogService());
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, new FakeLogService());

            await provedor.EnviarAsync(CriarConfiguracao(ChaveDeTeste), CriarMensagem(DestinatarioTeste, "Destinatario", "Assunto", "Corpo"), RemetenteEmail, RemetenteNome);

            Assert.Single(handler.Requisicoes);
            Assert.Equal(0, handler.ChamadasForaDoRoteiro);
        }

        [Fact]
        public async Task Rede_DuasFalhasEDepoisSucesso_DaSucessoComTresTentativas()
        {
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.FalharRede();
            handler.FalharRede();
            handler.Responder(HttpStatusCode.OK);
            using ComunicacaoService comunicacao = CriarComunicacao(handler, new FakeLogService());
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, new FakeLogService());

            await provedor.EnviarAsync(CriarConfiguracao(ChaveDeTeste), CriarMensagem(DestinatarioTeste, "Destinatario", "Assunto", "Corpo"), RemetenteEmail, RemetenteNome);

            Assert.Equal(0, handler.ChamadasForaDoRoteiro);
            Assert.Equal(3, handler.Requisicoes.Count);
        }

        [Fact]
        public async Task Erro500TresVezes_DaIndisponivelComTresPedidos()
        {
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.Responder(HttpStatusCode.InternalServerError);
            handler.Responder(HttpStatusCode.InternalServerError);
            handler.Responder(HttpStatusCode.InternalServerError);
            using ComunicacaoService comunicacao = CriarComunicacao(handler, new FakeLogService());
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, new FakeLogService());

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                provedor.EnviarAsync(CriarConfiguracao(ChaveDeTeste), CriarMensagem(DestinatarioTeste, "Destinatario", "Assunto", "Corpo"), RemetenteEmail, RemetenteNome));

            Assert.Equal(ConstantsMessage.ErroEmailResendIndisponivel, excecao.Message);
            Assert.Equal(0, handler.ChamadasForaDoRoteiro);
            Assert.Equal(3, handler.Requisicoes.Count);
        }

        /// <summary>(a) 500 tres vezes com segredos no corpo: 3 pedidos, depois indisponivel, e nada sensivel na excecao nem no log (o mesmo log do provedor e do servico).</summary>
        [Fact]
        public async Task Erro500ComSegredosNoCorpo_TresPedidosNaoVazaNemNoLogNemNaExcecao()
        {
            string corpo = "{\"message\":\"instavel: " + ChaveSecreta + " " + DestinatarioSecreto + " " + NomeSecreto + " " + AssuntoSecreto + " " + TokenCorpoSecreto + "\"}";
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.Responder(HttpStatusCode.InternalServerError, corpo);
            handler.Responder(HttpStatusCode.InternalServerError, corpo);
            handler.Responder(HttpStatusCode.InternalServerError, corpo);
            FakeLogService log = new FakeLogService();
            using ComunicacaoService comunicacao = CriarComunicacao(handler, log);
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, log);
            EmailMensagem mensagem = CriarMensagem(DestinatarioSecreto, NomeSecreto, AssuntoSecreto, TokenCorpoSecreto);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                provedor.EnviarAsync(CriarConfiguracao(ChaveSecreta, AmbienteIntegracao.PRODUCAO), mensagem, RemetenteEmail, RemetenteNome));

            Assert.Equal(ConstantsMessage.ErroEmailResendIndisponivel, excecao.Message);
            Assert.Equal(3, handler.Requisicoes.Count);
            Assert.Equal(0, handler.ChamadasForaDoRoteiro);
            AfirmarSemVazamento(log, excecao, new[] { ChaveSecreta, DestinatarioSecreto, NomeSecreto, AssuntoSecreto, TokenCorpoSecreto });
            AfirmarLinhaDoComunicacao(log, 500);
        }

        /// <summary>(b) Falha de rede com segredos na mensagem da excecao, nas 3 tentativas: nada sensivel na excecao nem no log (o mesmo log do provedor e do servico).</summary>
        [Fact]
        public async Task FalhaDeRedeComSegredosNaMensagem_TresTentativasNaoVazaNemNoLogNemNaExcecao()
        {
            string mensagemComSegredos = "falha de rede: " + ChaveSecreta + " " + DestinatarioSecreto + " " + NomeSecreto + " " + AssuntoSecreto + " " + TokenCorpoSecreto;
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.FalharRedeComMensagem(mensagemComSegredos);
            handler.FalharRedeComMensagem(mensagemComSegredos);
            handler.FalharRedeComMensagem(mensagemComSegredos);
            FakeLogService log = new FakeLogService();
            using ComunicacaoService comunicacao = CriarComunicacao(handler, log);
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, log);
            EmailMensagem mensagem = CriarMensagem(DestinatarioSecreto, NomeSecreto, AssuntoSecreto, TokenCorpoSecreto);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                provedor.EnviarAsync(CriarConfiguracao(ChaveSecreta, AmbienteIntegracao.PRODUCAO), mensagem, RemetenteEmail, RemetenteNome));

            Assert.Equal(ConstantsMessage.ErroEmailResendIndisponivel, excecao.Message);
            Assert.Equal(3, handler.Requisicoes.Count);
            Assert.Equal(0, handler.ChamadasForaDoRoteiro);
            AfirmarSemVazamento(log, excecao, new[] { ChaveSecreta, DestinatarioSecreto, NomeSecreto, AssuntoSecreto, TokenCorpoSecreto });
            AfirmarLinhaDoComunicacao(log, 0);
        }

        [Theory]
        [InlineData(400)]
        [InlineData(401)]
        [InlineData(403)]
        [InlineData(404)]
        [InlineData(409)]
        [InlineData(422)]
        [InlineData(429)]
        public async Task ErroDoCliente_NaoRepeteEUmPedidoSo(int statusCode)
        {
            HandlerRoteirizado handler = new HandlerRoteirizado();
            handler.Responder((HttpStatusCode)statusCode);
            using ComunicacaoService comunicacao = CriarComunicacao(handler, new FakeLogService());
            ResendEmailProvider provedor = new ResendEmailProvider(comunicacao, new FakeLogService());

            Exception excecao = await Assert.ThrowsAnyAsync<Exception>(() =>
                provedor.EnviarAsync(CriarConfiguracao(ChaveDeTeste), CriarMensagem(DestinatarioTeste, "Destinatario", "Assunto", "Corpo"), RemetenteEmail, RemetenteNome));

            Assert.Single(handler.Requisicoes);
            Assert.Equal(0, handler.ChamadasForaDoRoteiro);
            Assert.NotEqual(ConstantsMessage.ErroEmailResendIndisponivel, excecao.Message);
        }

        /// <summary>Recusa 400 (negocio) com segredos no corpo: BusinessException exata, um pedido, nada sensivel na excecao nem no log.</summary>
        [Fact]
        public async Task CorpoDeErroDoResend_Recusado400_NaoVazaSegredosNemNoLogNemNaExcecao()
        {
            await AfirmarCorpoSecretoNaoVaza<BusinessException>(400);
        }

        /// <summary>Erros de integracao (403 e 429) com segredos no corpo: IntegrationException exata, um pedido, nada sensivel na excecao nem no log.</summary>
        [Theory]
        [InlineData(403)]
        [InlineData(429)]
        public async Task CorpoDeErroDoResend_NaoVazaSegredosNemNoLogNemNaExcecao(int statusCode)
        {
            await AfirmarCorpoSecretoNaoVaza<IntegrationException>(statusCode);
        }
    }
}
