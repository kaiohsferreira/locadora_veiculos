using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Email;
using AutoVia.Integrations.Entities;
using AutoVia.Integrations.Extensions;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Email;
using AutoVia.Integrations.Interfaces;
using AutoVia.Integrations.Services;
using AutoVia.Integrations.Services.Email;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using System.Text.Json;

namespace AutoVia.Tests.Integrations.Email
{
    /// <summary>
    /// Testes do ResendEmailProvider com IComunicacaoService roteirizado (sem rede). O roteiro falha de forma
    /// explicita se for chamado fora do que o teste preparou, e cada teste confere ChamadasForaDoRoteiro.
    /// O fim da classe liga o provedor de verdade ao EmailGateway, ao IntegrationResolver e ao FAKE real.
    /// </summary>
    public class ResendEmailProviderTests
    {
        private const string BaseUrlResend = "https://api.resend.com";
        private const string BaseUrlDeEnfeite = "https://sandbox.email.exemplo.com.br";
        private const string RemetenteEmail = "nao-responda@autovia.com.br";
        private const string RemetenteNome = "AutoVia";
        private const string DestinatarioSandbox = "delivered@resend.dev";
        private const string NomeDestinatario = "Destinatario Teste";
        private const string ChaveDeTeste = "re_CHAVE_FICTICIA_0001";
        private const string IdentificadorTeste = "ENVIO-TESTE-0001";
        private const string ChaveSecreta = "re_SEGREDO_CHAVE_0002";
        private const string DestinatarioSecreto = "destinatario.secreto@exemplo.com";
        private const string NomeSecreto = "Nome Secreto Destinatario";
        private const string AssuntoSecreto = "Assunto Secreto 987";
        private const string TokenCorpoSecreto = "TOKEN-CORPO-555";
        private const string MensagemForaDoRoteiro = "Chamada HTTP fora do roteiro do teste.";
        private const string DestinatarioComum = "pessoa@exemplo.com";

        /// <summary>Um passo do roteiro de IComunicacaoService: status, corpo bruto, tipo de falha e, se preciso, o sucesso forcado.</summary>
        private sealed record RespostaRoteirizada(int StatusCode, string? Corpo, bool FalhaRede, bool Timeout, bool? SucessoForcado);

        /// <summary>IComunicacaoService roteirizado: cada chamada consome o proximo passo; chamada fora do roteiro falha e e contada.</summary>
        private sealed class ComunicacaoRoteirizada : IComunicacaoService
        {
            private readonly Queue<RespostaRoteirizada> _roteiro = new Queue<RespostaRoteirizada>();

            public List<RequestInfo> Requisicoes { get; } = new List<RequestInfo>();

            public int ChamadasForaDoRoteiro { get; private set; }

            public Exception? ExcecaoLancada { get; set; }

            public void Responder(int statusCode, string? corpo = null)
            {
                _roteiro.Enqueue(new RespostaRoteirizada(statusCode, corpo, false, false, null));
            }

            /// <summary>Status 2xx que o ComunicacaoService devolveria com IsSuccess = false (resposta que nao pode ser lida).</summary>
            public void ResponderSemSucesso(int statusCode, string? corpo = null)
            {
                _roteiro.Enqueue(new RespostaRoteirizada(statusCode, corpo, false, false, false));
            }

            public void FalharRede()
            {
                _roteiro.Enqueue(new RespostaRoteirizada(0, null, true, false, null));
            }

            public void Expirar()
            {
                _roteiro.Enqueue(new RespostaRoteirizada(0, null, true, true, null));
            }

            public Task<RequestResponse<T>> SendAsync<T>(RequestInfo request, CancellationToken cancellationToken = default)
            {
                Requisicoes.Add(request);

                if (ExcecaoLancada != null)
                {
                    throw ExcecaoLancada;
                }

                if (_roteiro.Count == 0)
                {
                    ChamadasForaDoRoteiro++;
                    throw new InvalidOperationException(MensagemForaDoRoteiro);
                }

                RespostaRoteirizada passo = _roteiro.Dequeue();

                RequestResponse<T> resposta = new RequestResponse<T>
                {
                    StatusCode = passo.StatusCode,
                    RawContent = passo.Corpo,
                    IsNetworkFailure = passo.FalhaRede || passo.Timeout,
                    IsTimeout = passo.Timeout,
                    Attempts = 1
                };

                bool sucesso = passo.SucessoForcado ?? (passo.StatusCode >= 200 && passo.StatusCode <= 299 && !passo.FalhaRede && !passo.Timeout);

                if (sucesso)
                {
                    resposta.IsSuccess = true;

                    // Como o ComunicacaoService real: com string, o corpo 2xx vem cru e nunca falha na leitura.
                    if (typeof(T) == typeof(string))
                    {
                        resposta.Data = (T?)(object?)passo.Corpo;
                    }
                }

                return Task.FromResult(resposta);
            }
        }

        /// <summary>IHostEnvironment de teste para o FAKE real: ambiente Development e pasta de conteudo escolhida pelo teste.</summary>
        private sealed class AmbienteDeTeste : IHostEnvironment
        {
            public AmbienteDeTeste(string raizConteudo)
            {
                ContentRootPath = raizConteudo;
                ContentRootFileProvider = new NullFileProvider();
            }

            public string EnvironmentName { get; set; } = Environments.Development;

            public string ApplicationName { get; set; } = "AutoVia.Tests";

            public string ContentRootPath { get; set; }

            public IFileProvider ContentRootFileProvider { get; set; }
        }

        private static ResendEmailProvider CriarProvedor(ComunicacaoRoteirizada comunicacao, FakeLogService? log = null)
        {
            return new ResendEmailProvider(comunicacao, log ?? new FakeLogService());
        }

        private static ConfiguracaoIntegracao CriarConfiguracao(
            string baseUrl = BaseUrlResend,
            AmbienteIntegracao ambiente = AmbienteIntegracao.SANDBOX,
            string? apiKey = ChaveDeTeste,
            bool chaveProtegida = true,
            int timeoutMs = ConstantsIntegration.TimeoutPadraoMs)
        {
            Dictionary<string, IntegrationSettingValue> settings = new Dictionary<string, IntegrationSettingValue>(StringComparer.OrdinalIgnoreCase);

            if (apiKey != null)
            {
                settings.Add(ConstantsEmail.ChaveApiKey, new IntegrationSettingValue(apiKey, chaveProtegida));
            }

            settings.Add(ConstantsEmail.ChaveRemetenteEmail, new IntegrationSettingValue(RemetenteEmail, false));
            settings.Add(ConstantsEmail.ChaveRemetenteNome, new IntegrationSettingValue(RemetenteNome, false));

            return new ConfiguracaoIntegracao(ConstantsIntegration.Email, "E-mail", ambiente, baseUrl, timeoutMs, settings);
        }

        private static EmailMensagem CriarMensagem(
            string destinatario = DestinatarioSandbox,
            string? nome = NomeDestinatario,
            string assunto = "Redefinicao de senha",
            string corpo = "Corpo de teste",
            string? html = null,
            string? etiqueta = "recuperacao-senha")
        {
            return new EmailMensagem
            {
                DestinatarioEmail = destinatario,
                DestinatarioNome = nome,
                Assunto = assunto,
                CorpoTexto = corpo,
                CorpoHtml = html,
                Etiqueta = etiqueta,
                IdentificadorEnvio = IdentificadorTeste
            };
        }

        private static Task EnviarAsync(ResendEmailProvider provedor, ConfiguracaoIntegracao configuracao, EmailMensagem mensagem)
        {
            return provedor.EnviarAsync(configuracao, mensagem, RemetenteEmail, RemetenteNome);
        }

        private static JsonDocument DocumentoDoCorpo(RequestInfo requisicao)
        {
            return JsonDocument.Parse(IntegrationSerializer.Serialize(requisicao.Body));
        }

        private static List<string> NomesDosCampos(JsonDocument documento)
        {
            List<string> nomes = new List<string>();

            foreach (JsonProperty propriedade in documento.RootElement.EnumerateObject())
            {
                nomes.Add(propriedade.Name);
            }

            return nomes;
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

        /// <summary>Confere uma falha HTTP: uma unica chamada, sem repetir, e a mensagem do contrato.</summary>
        private static async Task AfirmarFalhaHttp<TExcecao>(int statusCode, string mensagemEsperada) where TExcecao : Exception
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(statusCode, "{\"message\":\"corpo do provedor\"}");
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            TExcecao excecao = await Assert.ThrowsAsync<TExcecao>(() => EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem()));

            Assert.Equal(mensagemEsperada, excecao.Message);
            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        /// <summary>Resposta com segredos no corpo: a recusa acontece com o tipo exato, um unico pedido e nada sensivel na excecao nem no log.</summary>
        private static async Task AfirmarCorpoSecretoNaoVaza<TExcecao>(int statusCode) where TExcecao : Exception
        {
            string corpo = "{\"message\":\"recusado: " + ChaveSecreta + " " + DestinatarioSecreto + " " + NomeSecreto + " " + AssuntoSecreto + " " + TokenCorpoSecreto + "\"}";
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(statusCode, corpo);
            FakeLogService log = new FakeLogService();
            ResendEmailProvider provedor = CriarProvedor(comunicacao, log);
            EmailMensagem mensagem = CriarMensagem(destinatario: DestinatarioSecreto, nome: NomeSecreto, assunto: AssuntoSecreto, corpo: TokenCorpoSecreto);

            TExcecao excecao = await Assert.ThrowsAsync<TExcecao>(() => EnviarAsync(provedor, CriarConfiguracao(apiKey: ChaveSecreta, ambiente: AmbienteIntegracao.PRODUCAO), mensagem));

            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            AfirmarSemVazamento(log, excecao, new[] { ChaveSecreta, DestinatarioSecreto, NomeSecreto, AssuntoSecreto, TokenCorpoSecreto });
        }

        private static string CriarPastaTemporaria()
        {
            string raiz = Path.Combine(Path.GetTempPath(), "autovia-resend-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(raiz);
            return raiz;
        }

        private static string PastaCaixaFake(string raiz)
        {
            return Path.Combine(raiz, ConstantsEmail.PastaAppData, ConstantsEmail.PastaEmailFake);
        }

        // ------------------------------------------------------------------
        // Registro: FAKE antes do RESEND (R1 e R2)
        // ------------------------------------------------------------------

        [Fact]
        public void Registro_FakeFicaAntesDoResend()
        {
            ServiceCollection services = new ServiceCollection();

            services.AddEmailIntegration();

            List<Type?> implementacoes = services
                .Where(descritor => descritor.ServiceType == typeof(IEmailProvider))
                .Select(descritor => descritor.ImplementationType)
                .ToList();

            Assert.Equal(new List<Type?> { typeof(FakeEmailProvider), typeof(ResendEmailProvider) }, implementacoes);
        }

        // ------------------------------------------------------------------
        // Pedido montado (R3, R4, R5, R15)
        // ------------------------------------------------------------------

        [Fact]
        public async Task Pedido_TemPostEmailsRemetenteCabecalhosEChaveDeIdempotencia()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem());

            RequestInfo requisicao = Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            Assert.Equal(BaseUrlResend, requisicao.BaseUrl);
            Assert.Equal(ConstantsEmail.ResendRecursoEmails, requisicao.Resource);
            Assert.Equal(HttpMethod.Post, requisicao.Method);
            Assert.True(requisicao.AllowRetry);
            Assert.Equal(IdentificadorTeste, requisicao.IdempotencyKey);
            Assert.Equal(ConstantsEmail.PrefixoBearer + ChaveDeTeste, requisicao.Headers[ConstantsEmail.CabecalhoAutorizacao]);
            Assert.Equal(ConstantsEmail.UserAgentResend, requisicao.Headers[ConstantsEmail.CabecalhoUserAgent]);
            Assert.False(requisicao.Headers.ContainsKey(ConstantsIntegration.CabecalhoIdempotencia));
            Assert.Null(requisicao.ContentType);
        }

        [Fact]
        public async Task Pedido_CorpoTemSoOsCamposDoContratoComUmDestinatario()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem(html: "<p>Corpo</p>"));

            RequestInfo requisicao = Assert.Single(comunicacao.Requisicoes);
            using JsonDocument documento = DocumentoDoCorpo(requisicao);
            Assert.Equal(new List<string> { "from", "to", "subject", "text", "html", "tags" }, NomesDosCampos(documento));
            Assert.Equal(RemetenteNome + " <" + RemetenteEmail + ">", documento.RootElement.GetProperty("from").GetString());
            Assert.Equal(1, documento.RootElement.GetProperty("to").GetArrayLength());
            Assert.Equal(DestinatarioSandbox, documento.RootElement.GetProperty("to")[0].GetString());
            Assert.Equal("recuperacao-senha", documento.RootElement.GetProperty("tags")[0].GetProperty("value").GetString());
            Assert.Equal(ConstantsEmail.ResendTagNome, documento.RootElement.GetProperty("tags")[0].GetProperty("name").GetString());
            Assert.DoesNotContain(NomeDestinatario, IntegrationSerializer.Serialize(requisicao.Body));
        }

        [Fact]
        public async Task Pedido_SemHtmlESemEtiquetaTemSoFromToSubjectEText()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem(html: null, etiqueta: null));

            RequestInfo requisicao = Assert.Single(comunicacao.Requisicoes);
            using JsonDocument documento = DocumentoDoCorpo(requisicao);
            Assert.Equal(new List<string> { "from", "to", "subject", "text" }, NomesDosCampos(documento));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("recuperacao senha")]
        [InlineData("cobranca-ç")]
        public async Task Pedido_EtiquetaInvalidaNaoVaiComoTag(string? etiqueta)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem(etiqueta: etiqueta));

            RequestInfo requisicao = Assert.Single(comunicacao.Requisicoes);
            using JsonDocument documento = DocumentoDoCorpo(requisicao);
            Assert.DoesNotContain("tags", NomesDosCampos(documento));
        }

        /// <summary>Limite exato: a etiqueta com 256 caracteres validos vai como tag.</summary>
        [Fact]
        public async Task Pedido_EtiquetaComExatamente256Caracteres_VaiComoTag()
        {
            const int tamanhoNoLimite = 256;
            string etiquetaNoLimite = new string('a', tamanhoNoLimite);
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem(etiqueta: etiquetaNoLimite));

            RequestInfo requisicao = Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            using JsonDocument documento = DocumentoDoCorpo(requisicao);
            Assert.Contains("tags", NomesDosCampos(documento));
            Assert.Equal(etiquetaNoLimite, documento.RootElement.GetProperty("tags")[0].GetProperty("value").GetString());
        }

        [Fact]
        public async Task Pedido_AssuntoEcorpoComAcentoChegamCertos()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem(assunto: "Redefinição de senha", corpo: "Ação concluída"));

            RequestInfo requisicao = Assert.Single(comunicacao.Requisicoes);
            using JsonDocument documento = DocumentoDoCorpo(requisicao);
            Assert.Equal("Redefinição de senha", documento.RootElement.GetProperty("subject").GetString());
            Assert.Equal("Ação concluída", documento.RootElement.GetProperty("text").GetString());
        }

        [Theory]
        [InlineData(ConstantsIntegration.TimeoutPadraoMs)]
        [InlineData(ConstantsIntegration.EsperaBaseMs)]
        public async Task Pedido_TempoLimiteVemDaConfiguracao(int timeoutMs)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(timeoutMs: timeoutMs), CriarMensagem());

            RequestInfo requisicao = Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(timeoutMs, requisicao.TimeoutMs);
        }

        [Fact]
        public async Task Pedido_ValoresSensiveisCobremChaveDestinatarioENome()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem());

            RequestInfo requisicao = Assert.Single(comunicacao.Requisicoes);
            Assert.Contains(ChaveDeTeste, requisicao.SensitiveValues);
            Assert.Contains(DestinatarioSandbox, requisicao.SensitiveValues);
            Assert.Contains(NomeDestinatario, requisicao.SensitiveValues);
        }

        // ------------------------------------------------------------------
        // Travas antes da rede (B.2, p1 a p7)
        // ------------------------------------------------------------------

        [Theory]
        [InlineData("http://api.resend.com")]
        [InlineData("https://api.resend.com.evil.com")]
        [InlineData("https://evil.com")]
        [InlineData("https://user@api.resend.com")]
        [InlineData("https://api.resend.com/v1")]
        [InlineData("https://api.resend.com/?x=1")]
        [InlineData("https://api.resend.com:8443")]
        [InlineData("https://api.resend.com#x")]
        [InlineData("https://sandbox.email.exemplo.com.br")]
        [InlineData("")]
        public async Task BaseUrl_DiferenteDoOficial_RecusaAntesDaRede(string baseUrl)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(baseUrl: baseUrl), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailResendBaseUrlInvalida, excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }

        /// <summary>Letras parecidas fora do ASCII: o i sem ponto (U+0131) e o s longo (U+017F). A comparacao ja recusa os dois hoje; a checagem de ASCII e defesa em profundidade e garante a recusa se a comparacao mudar.</summary>
        [Theory]
        [InlineData("https://apı.resend.com")]
        [InlineData("https://api.reſend.com")]
        public async Task BaseUrl_LetraForaDoAscii_RecusaAntesDaRede(string baseUrl)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(baseUrl: baseUrl), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailResendBaseUrlInvalida, excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        [Theory]
        [InlineData("https://api.resend.com")]
        [InlineData("https://api.resend.com/")]
        [InlineData("HTTPS://API.RESEND.COM")]
        public async Task BaseUrl_OficialComOuSemBarraFinal_Envia(string baseUrl)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(baseUrl: baseUrl), CriarMensagem());

            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        public async Task Chave_AusenteOuEmBranco_LancaChaveObrigatoriaSemRede(string? apiKey)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(apiKey: apiKey), CriarMensagem()));

            Assert.Equal(ConstantsEmail.ChaveApiKey, excecao.Chave);
            Assert.Equal(string.Format(ConstantsMessageIntegration.ErroChaveObrigatoriaAusente, ConstantsIntegration.Email, ConstantsEmail.ChaveApiKey), excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Fact]
        public async Task Chave_DefinirNoBanco_LancaChaveNaoConfiguradaSemRede()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(apiKey: ConstantsValues.MarcadorValorNaoDefinido), CriarMensagem()));

            Assert.Equal(string.Format(ConstantsMessageIntegration.ErroChaveNaoConfigurada, ConstantsIntegration.Email, ConstantsEmail.ChaveApiKey), excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Fact]
        public async Task Chave_NaoProtegida_RecusaSemRede()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(chaveProtegida: false), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailResendChaveNaoProtegida, excecao.Message);
            Assert.Equal(ConstantsEmail.ChaveApiKey, excecao.Chave);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Theory]
        [InlineData("sk_teste_0001")]
        [InlineData("re_com espaco")]
        [InlineData("re_linha\n")]
        [InlineData("re_")]
        public async Task Chave_FormatoInvalido_RecusaSemRedeEScheNaoVazaAChave(string apiKey)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(apiKey: apiKey), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailResendChaveInvalida, excecao.Message);
            Assert.Equal(ConstantsEmail.ChaveApiKey, excecao.Chave);
            Assert.DoesNotContain(apiKey, excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Fact]
        public async Task Chave_ComMaisDeDuzentosECinquentaESeisCaracteres_RecusaSemRede()
        {
            string chaveLonga = "re_" + new string('a', ConstantsEmail.ChaveApiKeyTamanhoMaximo - 2);
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(apiKey: chaveLonga), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailResendChaveInvalida, excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }

        /// <summary>Limite exato: a chave com 256 caracteres e aceita e vai para a rede.</summary>
        [Fact]
        public async Task Chave_ComExatamente256Caracteres_Envia()
        {
            string chaveNoLimite = "re_" + new string('a', ConstantsEmail.ChaveApiKeyTamanhoMaximo - "re_".Length);
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(apiKey: chaveNoLimite), CriarMensagem());

            Assert.Equal(ConstantsEmail.ChaveApiKeyTamanhoMaximo, chaveNoLimite.Length);
            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        [Theory]
        [InlineData("sem-arroba")]
        [InlineData("a@b.com, c@d.com")]
        [InlineData("Nome <a@b.com>")]
        [InlineData("a@b.com\r\nBcc: x@y.com")]
        public async Task Remetente_EmailInvalido_RecusaSemRede(string remetenteEmail)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                provedor.EnviarAsync(CriarConfiguracao(), CriarMensagem(), remetenteEmail, RemetenteNome));

            Assert.Equal(ConstantsMessage.ErroEmailResendRemetenteInvalido, excecao.Message);
            Assert.Equal(ConstantsEmail.ChaveRemetenteEmail, excecao.Chave);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Theory]
        [InlineData("Nome <x>")]
        [InlineData("Nome, X")]
        [InlineData("Nome\"X")]
        [InlineData("Nome;X")]
        [InlineData("Nome@X")]
        [InlineData("Nome\r\nX")]
        [InlineData("Nome\\X")]
        public async Task Remetente_NomeComCaractereProibido_RecusaSemRede(string remetenteNome)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                provedor.EnviarAsync(CriarConfiguracao(), CriarMensagem(), RemetenteEmail, remetenteNome));

            Assert.Equal(ConstantsMessage.ErroEmailResendRemetenteInvalido, excecao.Message);
            Assert.Equal(ConstantsEmail.ChaveRemetenteNome, excecao.Chave);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Fact]
        public async Task Remetente_NomeComMaisDeCentoEVinte_RecusaSemRede()
        {
            string nomeLongo = new string('a', ConstantsEmail.RemetenteNomeTamanhoMaximo + 1);
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                provedor.EnviarAsync(CriarConfiguracao(), CriarMensagem(), RemetenteEmail, nomeLongo));

            Assert.Equal(ConstantsMessage.ErroEmailResendRemetenteInvalido, excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }

        [Fact]
        public async Task Remetente_NomeComAcentoEValido_Envia()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await provedor.EnviarAsync(CriarConfiguracao(), CriarMensagem(), RemetenteEmail, "Locadora Ação");

            Assert.Single(comunicacao.Requisicoes);
        }

        /// <summary>Limite exato: o nome do remetente com 120 caracteres e aceito.</summary>
        [Fact]
        public async Task Remetente_NomeComExatamente120Caracteres_Envia()
        {
            string nomeNoLimite = new string('a', ConstantsEmail.RemetenteNomeTamanhoMaximo);
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await provedor.EnviarAsync(CriarConfiguracao(), CriarMensagem(), RemetenteEmail, nomeNoLimite);

            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        /// <summary>Limite exato: o e-mail do remetente com 254 caracteres e aceito.</summary>
        [Fact]
        public async Task Remetente_EmailComExatamente254Caracteres_Envia()
        {
            string dominio = "@exemplo.com";
            string remetenteNoLimite = new string('a', ConstantsEmail.RemetenteEmailTamanhoMaximo - dominio.Length) + dominio;
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            Assert.Equal(ConstantsEmail.RemetenteEmailTamanhoMaximo, remetenteNoLimite.Length);
            await provedor.EnviarAsync(CriarConfiguracao(), CriarMensagem(), remetenteNoLimite, RemetenteNome);

            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        [Theory]
        [InlineData(AmbienteIntegracao.SANDBOX, "delivered@resend.dev")]
        [InlineData(AmbienteIntegracao.SANDBOX, "delivered+x@resend.dev")]
        [InlineData(AmbienteIntegracao.SANDBOX, "DELIVERED@RESEND.DEV")]
        [InlineData(AmbienteIntegracao.HOMOLOGACAO, "delivered@resend.dev")]
        public async Task Ambiente_NaoProducao_AceitaSoDominioResendDev(AmbienteIntegracao ambiente, string destinatario)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(ambiente: ambiente), CriarMensagem(destinatario: destinatario));

            Assert.Single(comunicacao.Requisicoes);
        }

        [Theory]
        [InlineData(AmbienteIntegracao.SANDBOX, "pessoa@exemplo.com")]
        [InlineData(AmbienteIntegracao.SANDBOX, "x@sub.resend.dev")]
        [InlineData(AmbienteIntegracao.SANDBOX, "x@notresend.dev")]
        [InlineData(AmbienteIntegracao.SANDBOX, "x@resend.dev.evil.com")]
        [InlineData(AmbienteIntegracao.SANDBOX, "x@resend.dev.")]
        [InlineData(AmbienteIntegracao.HOMOLOGACAO, "pessoa@exemplo.com")]
        public async Task Ambiente_NaoProducao_RecusaOutroDominioSemRede(AmbienteIntegracao ambiente, string destinatario)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                EnviarAsync(provedor, CriarConfiguracao(ambiente: ambiente), CriarMensagem(destinatario: destinatario)));

            Assert.Equal(ConstantsMessage.ErroEmailResendDestinatarioForaDoTeste, excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }

        /// <summary>Um unico arroba e obrigatorio fora de PRODUCAO: dois ou mais, mesmo terminando em resend.dev, sao recusados sem rede.</summary>
        [Theory]
        [InlineData(AmbienteIntegracao.SANDBOX, "a@b@resend.dev")]
        [InlineData(AmbienteIntegracao.HOMOLOGACAO, "a@b@resend.dev")]
        public async Task Ambiente_NaoProducao_ArrobaDuplo_RecusaSemRede(AmbienteIntegracao ambiente, string destinatario)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                EnviarAsync(provedor, CriarConfiguracao(ambiente: ambiente), CriarMensagem(destinatario: destinatario)));

            Assert.Equal(ConstantsMessage.ErroEmailResendDestinatarioForaDoTeste, excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        [Fact]
        public async Task Ambiente_Producao_EnviaParaQualquerEndereco()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(200);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(ambiente: AmbienteIntegracao.PRODUCAO), CriarMensagem(destinatario: DestinatarioComum));

            Assert.Single(comunicacao.Requisicoes);
        }

        // ------------------------------------------------------------------
        // Resposta do Resend (R6, R11)
        // ------------------------------------------------------------------

        [Theory]
        [InlineData(200, "")]
        [InlineData(201, "nao e json")]
        [InlineData(202, "{\"x\":1}")]
        public async Task Sucesso_2xxSemIdLegivelOuCorpoEstranho_NaoLanca(int statusCode, string corpo)
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Responder(statusCode, corpo);
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            await EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem());

            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        /// <summary>Resposta 2xx que o ComunicacaoService nao conseguiu ler (IsSuccess = false) vira resposta inesperada, com um pedido.</summary>
        [Fact]
        public async Task Resposta2xxSemSucesso_ViraRespostaInesperada()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.ResponderSemSucesso(200, "{}");
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailResendRespostaInesperada, excecao.Message);
            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        [Theory]
        [InlineData(400)]
        [InlineData(422)]
        public async Task Recusado_400E422_ViramBusinessException(int statusCode)
        {
            await AfirmarFalhaHttp<BusinessException>(statusCode, ConstantsMessage.ErroEmailResendRecusado);
        }

        [Theory]
        [InlineData(401)]
        [InlineData(403)]
        public async Task Credencial_401E403_ViramIntegrationException(int statusCode)
        {
            await AfirmarFalhaHttp<IntegrationException>(statusCode, ConstantsMessage.ErroEmailResendCredencial);
        }

        [Fact]
        public async Task Limite_429_ViraIntegrationException()
        {
            await AfirmarFalhaHttp<IntegrationException>(429, ConstantsMessage.ErroEmailResendLimite);
        }

        [Theory]
        [InlineData(500)]
        [InlineData(502)]
        [InlineData(503)]
        public async Task Indisponivel_5xx_ViraIntegrationException(int statusCode)
        {
            await AfirmarFalhaHttp<IntegrationException>(statusCode, ConstantsMessage.ErroEmailResendIndisponivel);
        }

        [Theory]
        [InlineData(404)]
        [InlineData(405)]
        [InlineData(409)]
        [InlineData(302)]
        public async Task RespostaInesperada_OutrosHttp_ViraIntegrationException(int statusCode)
        {
            await AfirmarFalhaHttp<IntegrationException>(statusCode, ConstantsMessage.ErroEmailResendRespostaInesperada);
        }

        [Fact]
        public async Task Rede_SemResposta_ViraIndisponivel()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.FalharRede();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailResendIndisponivel, excecao.Message);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        [Fact]
        public async Task Tempo_Esgotado_ViraIndisponivel()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.Expirar();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailResendIndisponivel, excecao.Message);
            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
        }

        [Fact]
        public async Task ExcecaoInesperadaDentroDoProvedor_SemInner_SemDadoNoLog()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.ExcecaoLancada = new InvalidOperationException("vazou " + ChaveDeTeste + " " + DestinatarioSandbox + " " + TokenCorpoSecreto);
            FakeLogService log = new FakeLogService();
            ResendEmailProvider provedor = CriarProvedor(comunicacao, log);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(), CriarMensagem()));

            Assert.Equal(ConstantsMessage.ErroEmailEnviar, excecao.Message);
            Assert.Null(excecao.InnerException);
            Assert.Contains(log.Entries, entrada => entrada.Contains(string.Format(ConstantsMessage.LogEmailTipoFalha, nameof(InvalidOperationException)), StringComparison.Ordinal));
            Assert.DoesNotContain(log.Entries, entrada => entrada.Contains(ChaveDeTeste) || entrada.Contains(DestinatarioSandbox) || entrada.Contains(TokenCorpoSecreto));
            AfirmarSemVazamento(log, excecao, new[] { ChaveDeTeste, DestinatarioSandbox, TokenCorpoSecreto });
        }

        // ------------------------------------------------------------------
        // Segredos (R10): nada sensivel em mensagem de erro nem em log
        // ------------------------------------------------------------------

        [Theory]
        [InlineData(400)]
        [InlineData(422)]
        public async Task CorpoDoResend_Recusado_NaoVazaNemNaExcecaoNemNoLog(int statusCode)
        {
            await AfirmarCorpoSecretoNaoVaza<BusinessException>(statusCode);
        }

        [Theory]
        [InlineData(403)]
        [InlineData(429)]
        [InlineData(500)]
        public async Task CorpoDoResend_NaoVazaNemNaExcecaoNemNoLog(int statusCode)
        {
            await AfirmarCorpoSecretoNaoVaza<IntegrationException>(statusCode);
        }

        [Fact]
        public async Task Rede_NaoVazaSegredosNaExcecaoNemNoLog()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            comunicacao.FalharRede();
            FakeLogService log = new FakeLogService();
            ResendEmailProvider provedor = CriarProvedor(comunicacao, log);
            EmailMensagem mensagem = CriarMensagem(destinatario: DestinatarioSecreto, nome: NomeSecreto, assunto: AssuntoSecreto, corpo: TokenCorpoSecreto);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => EnviarAsync(provedor, CriarConfiguracao(apiKey: ChaveSecreta, ambiente: AmbienteIntegracao.PRODUCAO), mensagem));

            Assert.Equal(ConstantsMessage.ErroEmailResendIndisponivel, excecao.Message);
            Assert.Single(comunicacao.Requisicoes);
            Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            AfirmarSemVazamento(log, excecao, new[] { ChaveSecreta, DestinatarioSecreto, NomeSecreto, AssuntoSecreto, TokenCorpoSecreto });
        }

        // ------------------------------------------------------------------
        // Ligacao de verdade (R1, R2, R12): provedor real + gateway real + resolver real + FAKE real
        // ------------------------------------------------------------------

        /// <summary>Monta o gateway com o resolver, o FAKE e o RESEND reais; so o repositorio e a rede sao de mentira.</summary>
        private static EmailGateway MontarGatewayReal(Integration integracao, ComunicacaoRoteirizada comunicacao, string raiz, EmailFakeStore store, FakeLogService log)
        {
            FakeIntegrationRepository repositorio = new FakeIntegrationRepository();
            repositorio.Add(integracao);

            IntegrationResolver resolver = new IntegrationResolver(repositorio, new MemoryCache(new MemoryCacheOptions()), log);
            FakeEmailProvider fake = new FakeEmailProvider(store, new AmbienteDeTeste(raiz), log);
            ResendEmailProvider resend = new ResendEmailProvider(comunicacao, log);

            return new EmailGateway(resolver, new IEmailProvider[] { fake, resend }, log);
        }

        private static Integration CriarIntegracaoNoBanco(string provedor, AmbienteIntegracao ambiente, string baseUrl, string apiKey)
        {
            Integration integration = new Integration
            {
                IdIntegration = 2,
                Codigo = ConstantsIntegration.Email,
                Nome = "E-mail",
                Ambiente = ambiente,
                BaseUrl = baseUrl,
                TimeoutMs = ConstantsIntegration.TimeoutPadraoMs,
                Ativo = true
            };

            integration.Settings.Add(new IntegrationSetting { Chave = ConstantsEmail.ChaveProvedor, Valor = provedor, Protegido = false });
            integration.Settings.Add(new IntegrationSetting { Chave = ConstantsEmail.ChaveApiKey, Valor = apiKey, Protegido = true });
            integration.Settings.Add(new IntegrationSetting { Chave = ConstantsEmail.ChaveRemetenteEmail, Valor = RemetenteEmail, Protegido = false });
            integration.Settings.Add(new IntegrationSetting { Chave = ConstantsEmail.ChaveRemetenteNome, Valor = RemetenteNome, Protegido = false });

            return integration;
        }

        [Fact]
        public void Ligacao_NomeDoProvedorResendEhRESEND()
        {
            ResendEmailProvider provedor = new ResendEmailProvider(new ComunicacaoRoteirizada(), new FakeLogService());

            Assert.Equal(ConstantsEmail.ProvedorResend, provedor.Nome);
        }

        [Theory]
        [InlineData("RESEND")]
        [InlineData("resend")]
        public async Task Ligacao_ProvedorRESEND_EscolheOResendESemGravarNaCaixaFake(string provedorConfigurado)
        {
            string raiz = CriarPastaTemporaria();
            try
            {
                ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
                comunicacao.Responder(200);
                EmailFakeStore store = new EmailFakeStore();
                EmailGateway gateway = MontarGatewayReal(CriarIntegracaoNoBanco(provedorConfigurado, AmbienteIntegracao.SANDBOX, BaseUrlResend, ChaveDeTeste), comunicacao, raiz, store, new FakeLogService());

                await gateway.EnviarAsync(CriarMensagem(destinatario: DestinatarioSandbox));

                Assert.Single(comunicacao.Requisicoes);
                Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
                Assert.Equal(0, store.Quantidade);
                Assert.False(Directory.Exists(PastaCaixaFake(raiz)));
            }
            finally
            {
                Directory.Delete(raiz, true);
            }
        }

        [Fact]
        public async Task Ligacao_SandboxComDestinatarioForaDeResendDev_RecusaComZeroPedidos()
        {
            string raiz = CriarPastaTemporaria();
            try
            {
                ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
                EmailGateway gateway = MontarGatewayReal(CriarIntegracaoNoBanco(ConstantsEmail.ProvedorResend, AmbienteIntegracao.SANDBOX, BaseUrlResend, ChaveDeTeste), comunicacao, raiz, new EmailFakeStore(), new FakeLogService());

                IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => gateway.EnviarAsync(CriarMensagem(destinatario: DestinatarioComum)));

                Assert.Equal(ConstantsMessage.ErroEmailResendDestinatarioForaDoTeste, excecao.Message);
                Assert.Empty(comunicacao.Requisicoes);
                Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            }
            finally
            {
                Directory.Delete(raiz, true);
            }
        }

        [Fact]
        public async Task Ligacao_SandboxComDestinatarioResendDev_GeraUmPedido()
        {
            string raiz = CriarPastaTemporaria();
            try
            {
                ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
                comunicacao.Responder(200);
                EmailGateway gateway = MontarGatewayReal(CriarIntegracaoNoBanco(ConstantsEmail.ProvedorResend, AmbienteIntegracao.SANDBOX, BaseUrlResend, ChaveDeTeste), comunicacao, raiz, new EmailFakeStore(), new FakeLogService());

                await gateway.EnviarAsync(CriarMensagem(destinatario: DestinatarioSandbox));

                Assert.Single(comunicacao.Requisicoes);
                Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            }
            finally
            {
                Directory.Delete(raiz, true);
            }
        }

        [Fact]
        public async Task Ligacao_HomologacaoComDestinatarioForaDeResendDev_RecusaComZeroPedidos()
        {
            string raiz = CriarPastaTemporaria();
            try
            {
                ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
                EmailGateway gateway = MontarGatewayReal(CriarIntegracaoNoBanco(ConstantsEmail.ProvedorResend, AmbienteIntegracao.HOMOLOGACAO, BaseUrlResend, ChaveDeTeste), comunicacao, raiz, new EmailFakeStore(), new FakeLogService());

                IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() => gateway.EnviarAsync(CriarMensagem(destinatario: DestinatarioComum)));

                Assert.Equal(ConstantsMessage.ErroEmailResendDestinatarioForaDoTeste, excecao.Message);
                Assert.Empty(comunicacao.Requisicoes);
                Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            }
            finally
            {
                Directory.Delete(raiz, true);
            }
        }

        [Fact]
        public async Task Ligacao_ProducaoComQualquerDestinatario_GeraUmPedido()
        {
            string raiz = CriarPastaTemporaria();
            try
            {
                ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
                comunicacao.Responder(200);
                EmailGateway gateway = MontarGatewayReal(CriarIntegracaoNoBanco(ConstantsEmail.ProvedorResend, AmbienteIntegracao.PRODUCAO, BaseUrlResend, ChaveDeTeste), comunicacao, raiz, new EmailFakeStore(), new FakeLogService());

                await gateway.EnviarAsync(CriarMensagem(destinatario: DestinatarioComum));

                Assert.Single(comunicacao.Requisicoes);
                Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            }
            finally
            {
                Directory.Delete(raiz, true);
            }
        }

        /// <summary>R2: com o FAKE escolhido, a chave de enfeite (DEFINIR_NO_BANCO) e o endereco de enfeite nao chamam a rede; a caixa de teste recebe a mensagem.</summary>
        [Fact]
        public async Task Ligacao_FakeComChaveDeEnfeite_EnviaPeloFakeSemChamarARede()
        {
            string raiz = CriarPastaTemporaria();
            try
            {
                ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
                EmailFakeStore store = new EmailFakeStore();
                EmailGateway gateway = MontarGatewayReal(CriarIntegracaoNoBanco(ConstantsEmail.ProvedorFake, AmbienteIntegracao.SANDBOX, BaseUrlDeEnfeite, ConstantsValues.MarcadorValorNaoDefinido), comunicacao, raiz, store, new FakeLogService());

                await gateway.EnviarAsync(CriarMensagem(destinatario: DestinatarioComum));

                string[] arquivos = Directory.GetFiles(PastaCaixaFake(raiz), "*" + ConstantsEmail.ExtensaoArquivoFake);
                Assert.Single(arquivos);
                Assert.Equal(1, store.Quantidade);
                Assert.Empty(comunicacao.Requisicoes);
                Assert.Equal(0, comunicacao.ChamadasForaDoRoteiro);
            }
            finally
            {
                Directory.Delete(raiz, true);
            }
        }

        // ------------------------------------------------------------------
        // Trava do arroba unico em chamada direta ao provedor (P1)
        // ------------------------------------------------------------------

        [Fact]
        public async Task Ligacao_ProvedorDireto_ArrobaDuploEmSandbox_RecusaSemRede()
        {
            ComunicacaoRoteirizada comunicacao = new ComunicacaoRoteirizada();
            ResendEmailProvider provedor = CriarProvedor(comunicacao);

            IntegrationException excecao = await Assert.ThrowsAsync<IntegrationException>(() =>
                EnviarAsync(provedor, CriarConfiguracao(ambiente: AmbienteIntegracao.SANDBOX), CriarMensagem(destinatario: "a@b@resend.dev")));

            Assert.Equal(ConstantsMessage.ErroEmailResendDestinatarioForaDoTeste, excecao.Message);
            Assert.Empty(comunicacao.Requisicoes);
        }
    }
}
