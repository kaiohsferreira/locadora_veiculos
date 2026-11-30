using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Helpers;
using AutoVia.Tests.Fakes;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes HTTP da rota do aviso do Mercado Pago (POST /api/pagamentos/webhook/mercadopago; P7-BE-03, RF-33) pelo pipeline
    /// real, com o servico trocado por FakePagamentoWebhookService (o fluxo de assinatura e de baixa e provado em
    /// PagamentoWebhookServiceTests). Cobre: os valores crus chegam ao servico; 200 com recebido e no-store; 401, 400 e 502 no
    /// formato de ProblemDetails do projeto; 405 no GET; o corpo com campos a mais; o limite por IP de 120 por minuto (padrao,
    /// configurado e recusado com a mensagem do projeto); e o teto de 16 KB num servidor Kestrel real (o TestServer nao aplica o
    /// teto). Sem PostgreSQL e sem rede externa.
    /// </summary>
    public class PagamentoWebhookHttpTests : IDisposable
    {
        private const string RotaAviso = "/api/pagamentos/webhook/mercadopago";
        private const string CaminhoAvisoComDataId = RotaAviso + "?data.id=123456789&type=payment";
        private const string CabecalhoXSignature = "x-signature";
        private const string CabecalhoXRequestId = "x-request-id";
        private const string CabecalhoCacheControl = "Cache-Control";
        private const string ValorCacheSemArmazenar = "no-store";
        private const string AssinaturaDeTeste = "ts=1798761600,v1=0000000000000000000000000000000000000000000000000000000000000000";
        private const string RequestIdDeTeste = "req-http-1";
        private const string DataIdDeTeste = "123456789";
        private const string TipoDeTeste = "payment";
        private const string DataIdRepetido = "?data.id=1&data.id=2";
        private const string CampoRecebido = "recebido";
        private const string CampoDetail = "detail";
        private const string CampoErros = "errors";
        private const string CampoCorpo = "corpo";
        private const string TipoProblema = "application/problem+json";
        private const string TipoJson = "application/json";
        private const string TextoDoFramework = "Request body";
        private const string Emissor = "AutoVia.Api";
        private const string Audiencia = "AutoVia.Web";
        private const string CorpoComCamposAExtra = "{\"id\":\"123\",\"user_id\":456,\"live_mode\":false,\"campo_novo\":{\"x\":1},\"data\":{\"id\":\"123456789\"}}";
        private const string CorpoVazio = "{}";
        private const string VersaoSessaoDeTeste = "versao-de-teste";
        private const string NomeUsuarioDoTeste = "Usuario de teste";
        private const int IdFuncionarioDoTeste = 1;
        private const int IdEmpresaDoTeste = 1;
        private const int ExpiracaoTokenMinutos = 120;
        private const string ValorDoLimiteDeDois = "2";
        private const string ValorDoLimiteDeZero = "0";
        private const string ValorDoLimiteNegativo = "-5";
        private const int LimitePadrao = ConstantsValues.LimiteWebhookPagamentoPorMinutoPadrao;
        private const int CaracteresDoCorpoAcimaDoTeto = ConstantsValues.TamanhoMaximoCorpoWebhookPagamento + 1;
        private static readonly DateTime AgoraDoTeste = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Servidor de teste do aviso: configuracao em memoria, servico de mentira, log em memoria e relogio fixo. Sem banco.</summary>
        public class PagamentoWebhookWebFactory : WebApplicationFactory<Program>
        {
            private readonly string? _valorLimite;
            private readonly bool _servicoReal;

            /// <summary>Servidor de teste. servicoReal = verdadeiro deixa o IPagamentoWebhookService REAL do host (para o registro de DI).</summary>
            public PagamentoWebhookWebFactory(string? valorLimite = null, bool servicoReal = false)
            {
                _valorLimite = valorLimite;
                _servicoReal = servicoReal;
                ChaveJwt = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
                Servico = new FakePagamentoWebhookService();
                Log = new FakeLogService();
            }

            /// <summary>Chave JWT do servidor de teste (gerada a cada instancia).</summary>
            public string ChaveJwt { get; }

            /// <summary>Servico de mentira: os testes leem as chamadas e preparam a excecao da proxima.</summary>
            public FakePagamentoWebhookService Servico { get; }

            /// <summary>Log em memoria do servidor de teste.</summary>
            public FakeLogService Log { get; }

            /// <summary>Conferencia de sessao simulada: o teste do 405 com token precisa de uma sessao ativa.</summary>
            public FakeSessaoService Sessao { get; } = new FakeSessaoService();

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                builder.UseEnvironment("Testing");

                builder.ConfigureAppConfiguration((contexto, configuracao) =>
                {
                    Dictionary<string, string?> valores = new Dictionary<string, string?>
                    {
                        { "Jwt:Emissor", Emissor },
                        { "Jwt:Audiencia", Audiencia },
                        { "Jwt:ExpiracaoMinutos", "120" },
                        { "Jwt:Chave", ChaveJwt },
                        { "Autenticacao:LimitePublicoPorMinuto", "1000" },
                        { "Autenticacao:Recuperacao:UrlPublicaFront", "https://front.exemplo.com" },
                        { "ConnectionStrings:AutoViaConnection", "Host=localhost;Port=1;Database=teste_sem_banco;Username=teste;Password=teste" },
                        { ConstantsValues.ChaveLimiteWebhookPagamento, _valorLimite }
                    };

                    configuracao.AddInMemoryCollection(valores);
                });

                builder.ConfigureTestServices(services =>
                {
                    if (!_servicoReal)
                    {
                        services.RemoveAll<IPagamentoWebhookService>();
                        services.AddSingleton<IPagamentoWebhookService>(Servico);
                    }

                    services.RemoveAll<ILogService>();
                    services.AddSingleton<ILogService>(Log);
                    services.RemoveAll<IRelogio>();
                    services.AddSingleton<IRelogio>(new FakeRelogio(AgoraDoTeste));
                    services.RemoveAll<ISessaoService>();
                    services.AddSingleton<ISessaoService>(Sessao);
                });
            }
        }

        /// <summary>Servidor REAL (Kestrel em loopback, porta dinamica): o unico jeito de provar o teto de 16 KB do [RequestSizeLimit].</summary>
        public sealed class PagamentoWebhookKestrelWebFactory : PagamentoWebhookWebFactory
        {
            public PagamentoWebhookKestrelWebFactory()
            {
                UseKestrel(0);
            }
        }

        private readonly PagamentoWebhookWebFactory _fabrica;
        private readonly HttpClient _cliente;

        public PagamentoWebhookHttpTests()
        {
            _fabrica = new PagamentoWebhookWebFactory();
            _cliente = _fabrica.CreateClient();
        }

        public void Dispose()
        {
            _cliente.Dispose();
            _fabrica.Dispose();
        }

        private static HttpRequestMessage MontarAviso(string caminho, string? xSignature = null, string? xRequestId = null, string? corpo = null)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, caminho)
            {
                Content = new StringContent(corpo ?? CorpoVazio, Encoding.UTF8, TipoJson)
            };

            if (xSignature != null)
            {
                requisicao.Headers.TryAddWithoutValidation(CabecalhoXSignature, xSignature);
            }

            if (xRequestId != null)
            {
                requisicao.Headers.TryAddWithoutValidation(CabecalhoXRequestId, xRequestId);
            }

            return requisicao;
        }

        private static async Task<JsonElement> LerProblema(HttpResponseMessage resposta)
        {
            string corpo = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(corpo);

            return documento.RootElement.Clone();
        }

        private static ValidationException ErroDeDataId()
        {
            List<ValidationFailure> falhas = new List<ValidationFailure>
            {
                new ValidationFailure(ConstantsValues.ParametroDataIdWebhook, ConstantsMessage.ErroWebhookPagamentoAvisoInvalido)
            };

            return new ValidationException(falhas);
        }

        [Fact]
        public async Task SemAssinatura_Devolve401EmProblemJsonComWwwAuthenticate()
        {
            _fabrica.Servico.Excecao = new UnauthorizedException(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida);

            using HttpRequestMessage requisicao = MontarAviso(CaminhoAvisoComDataId);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            JsonElement problema = await LerProblema(resposta);
            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.Equal(TipoProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.Contains(ConstantsValues.TipoTokenBearer, resposta.Headers.WwwAuthenticate.ToString());
            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida, problema.GetProperty(CampoDetail).GetString());
        }

        [Fact]
        public async Task CabecalhosEParametros_ChegamCrusAoServico()
        {
            using HttpRequestMessage requisicao = MontarAviso(CaminhoAvisoComDataId, AssinaturaDeTeste, RequestIdDeTeste);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            ChamadaAvisoWebhook chamada = Assert.Single(_fabrica.Servico.Chamadas);
            Assert.Equal(AssinaturaDeTeste, chamada.XSignature);
            Assert.Equal(RequestIdDeTeste, chamada.XRequestId);
            Assert.Equal(DataIdDeTeste, chamada.DataId);
            Assert.Equal(TipoDeTeste, chamada.Tipo);
        }

        [Fact]
        public async Task SemCabecalhos_OServicoRecebeVazioEORespondeAssinaturaInvalida()
        {
            _fabrica.Servico.Excecao = new UnauthorizedException(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida);

            using HttpRequestMessage requisicao = MontarAviso(CaminhoAvisoComDataId);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            ChamadaAvisoWebhook chamada = Assert.Single(_fabrica.Servico.Chamadas);
            Assert.True(string.IsNullOrEmpty(chamada.XSignature));
        }

        [Fact]
        public async Task Valido_Devolve200ComRecebidoEComCacheSemArmazenar()
        {
            using HttpRequestMessage requisicao = MontarAviso(CaminhoAvisoComDataId, AssinaturaDeTeste, RequestIdDeTeste);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(documento.RootElement.GetProperty(CampoRecebido).GetBoolean());
            Assert.True(resposta.Headers.CacheControl?.NoStore == true, $"O Cache-Control deveria ser {ValorCacheSemArmazenar}.");
        }

        [Fact]
        public async Task DataIdInvalido_Devolve400ComAMensagemDoProjeto()
        {
            _fabrica.Servico.Excecao = ErroDeDataId();

            using HttpRequestMessage requisicao = MontarAviso(CaminhoAvisoComDataId, AssinaturaDeTeste, RequestIdDeTeste);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            JsonElement problema = await LerProblema(resposta);
            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(TipoProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAvisoInvalido, problema.GetProperty(CampoDetail).GetString());
        }

        [Fact]
        public async Task DataIdRepetido_ChegaComAVirgulaAoServico()
        {
            using HttpRequestMessage requisicao = MontarAviso(RotaAviso + DataIdRepetido, AssinaturaDeTeste, RequestIdDeTeste);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            ChamadaAvisoWebhook chamada = Assert.Single(_fabrica.Servico.Chamadas);
            Assert.Equal("1,2", chamada.DataId);
        }

        [Fact]
        public async Task ProvedorIndisponivel_Devolve502ComTextoFixo()
        {
            _fabrica.Servico.Excecao = new IntegrationException(ConstantsIntegration.Pagamento, ConstantsMessage.ErroWebhookPagamentoIndisponivel);

            using HttpRequestMessage requisicao = MontarAviso(CaminhoAvisoComDataId, AssinaturaDeTeste, RequestIdDeTeste);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            JsonElement problema = await LerProblema(resposta);
            Assert.Equal(HttpStatusCode.BadGateway, resposta.StatusCode);
            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoIndisponivel, problema.GetProperty(CampoDetail).GetString());
        }

        /// <summary>Sem token, o GET cai na politica padrao de autorizacao do projeto (401), antes do 405 de metodo nao aceito.</summary>
        [Fact]
        public async Task Get_SemToken_Devolve401PelaPoliticaPadrao()
        {
            using HttpResponseMessage resposta = await _cliente.GetAsync(RotaAviso);

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        }

        /// <summary>Com token de funcionario ativo, o GET devolve 405 em problem+json e o cabecalho Allow traz o POST.</summary>
        [Fact]
        public async Task Get_ComToken_Devolve405ComAllowPost()
        {
            _fabrica.Sessao.Situacao = new SessaoSituacaoVO
            {
                Ativo = true,
                IdEmpresa = IdEmpresaDoTeste,
                Cargo = CargoFuncionario.ATENDENTE,
                EmpresaAtiva = true,
                EmpresaOperadora = false
            };
            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, RotaAviso);
            requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, GerarTokenDeFuncionario());

            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.MethodNotAllowed, resposta.StatusCode);
            Assert.Equal(TipoProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.Contains(HttpMethod.Post.Method, resposta.Content.Headers.Allow);
        }

        private string GerarTokenDeFuncionario()
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = Emissor,
                Audiencia = Audiencia,
                ExpiracaoMinutos = ExpiracaoTokenMinutos,
                Chave = _fabrica.ChaveJwt
            };

            TokenService tokens = new TokenService(opcoes, new FakeLogService());

            return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, IdFuncionarioDoTeste, NomeUsuarioDoTeste, CargoFuncionario.ATENDENTE, VersaoSessaoDeTeste, false, IdFuncionarioDoTeste).Token;
        }

        [Fact]
        public async Task CorpoComCamposAExtraEIdsComoTexto_Devolve200()
        {
            using HttpRequestMessage requisicao = MontarAviso(CaminhoAvisoComDataId, AssinaturaDeTeste, RequestIdDeTeste, CorpoComCamposAExtra);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Single(_fabrica.Servico.Chamadas);
        }

        /// <summary>Contrato: id e user_id como texto ou como numero (os dois jeitos que o Mercado Pago manda) dao 200.</summary>
        [Theory]
        [InlineData("{\"id\":\"123\",\"user_id\":\"456\",\"data\":{\"id\":\"123456789\"}}")]
        [InlineData("{\"id\":123,\"user_id\":456,\"data\":{\"id\":123456789}}")]
        public async Task CorpoComIdEUserIdComoTextoOuNumero_Devolve200(string corpo)
        {
            using HttpRequestMessage requisicao = MontarAviso(CaminhoAvisoComDataId, AssinaturaDeTeste, RequestIdDeTeste, corpo);
            using HttpResponseMessage resposta = await _cliente.SendAsync(requisicao);

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.Single(_fabrica.Servico.Chamadas);
        }

        /// <summary>Contrato testes_que_entram: o host real resolve IPagamentoWebhookService na implementacao (registro de DI, sem o servico de mentira).</summary>
        [Fact]
        public void HostReal_ResolveOServicoDoAvisoComAImplementacao()
        {
            using PagamentoWebhookWebFactory fabrica = new PagamentoWebhookWebFactory(servicoReal: true);
            fabrica.CreateClient().Dispose();

            using IServiceScope escopo = fabrica.Services.CreateScope();
            IPagamentoWebhookService servico = escopo.ServiceProvider.GetRequiredService<IPagamentoWebhookService>();

            Assert.IsType<PagamentoWebhookService>(servico);
        }

        [Fact]
        public async Task LimitePadrao_Devolve429NaCentoEVinteEUmaChamadaNoMinuto()
        {
            await AssertLimiteAsync(_cliente, LimitePadrao);
        }

        [Fact]
        public async Task LimiteConfigurado_DoisPorMinuto_Devolve429NaTerceira()
        {
            using PagamentoWebhookWebFactory fabrica = new PagamentoWebhookWebFactory(ValorDoLimiteDeDois);
            using HttpClient cliente = fabrica.CreateClient();

            await AssertLimiteAsync(cliente, int.Parse(ValorDoLimiteDeDois, CultureInfo.InvariantCulture));
        }

        /// <summary>Confere que o limite de um minuto recusa a chamada logo depois do teto com 429 em problem+json e a mensagem do projeto.</summary>
        internal static async Task AssertLimiteAsync(HttpClient cliente, int limite)
        {
            for (int chamada = 1; chamada <= limite; chamada++)
            {
                using HttpRequestMessage dentro = MontarAviso(CaminhoAvisoComDataId, AssinaturaDeTeste, RequestIdDeTeste);
                using HttpResponseMessage respostaDentro = await cliente.SendAsync(dentro);
                Assert.NotEqual(HttpStatusCode.TooManyRequests, respostaDentro.StatusCode);
            }

            using HttpRequestMessage estourada = MontarAviso(CaminhoAvisoComDataId, AssinaturaDeTeste, RequestIdDeTeste);
            using HttpResponseMessage resposta = await cliente.SendAsync(estourada);

            JsonElement problema = await LerProblema(resposta);
            Assert.Equal(HttpStatusCode.TooManyRequests, resposta.StatusCode);
            Assert.Equal(ConstantsMessage.ErroLimiteRequisicoes, problema.GetProperty(CampoDetail).GetString());
        }

        [Fact]
        public async Task CorpoDe16KbMaisUm_NoKestrelReal_Devolve400ComErrosDoCorpo()
        {
            using PagamentoWebhookKestrelWebFactory fabrica = new PagamentoWebhookKestrelWebFactory();
            fabrica.StartServer();
            using HttpClient cliente = fabrica.CreateClient();
            byte[] corpoGrande = new byte[CaracteresDoCorpoAcimaDoTeto];

            using ByteArrayContent conteudo = new ByteArrayContent(corpoGrande);
            conteudo.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue(TipoJson);
            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, CaminhoAvisoComDataId)
            {
                Content = conteudo
            };
            requisicao.Headers.TryAddWithoutValidation(CabecalhoXSignature, AssinaturaDeTeste);
            requisicao.Headers.TryAddWithoutValidation(CabecalhoXRequestId, RequestIdDeTeste);
            requisicao.Headers.ExpectContinue = true;

            using HttpResponseMessage resposta = await cliente.SendAsync(requisicao);

            string textoResposta = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(textoResposta);
            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
            Assert.Equal(TipoProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.DoesNotContain(TextoDoFramework, textoResposta, StringComparison.OrdinalIgnoreCase);
            Assert.Equal(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroCampoInvalido, CampoCorpo), documento.RootElement.GetProperty(CampoErros).GetProperty(CampoCorpo)[0].GetString());
            Assert.Empty(fabrica.Servico.Chamadas);
            // Contrato A2: a recusa do corpo acima do teto sai sem registro de erro (o controller nao registra BadHttpRequestException).
            Assert.Empty(fabrica.Log.Erros);
        }

        /// <summary>Limite exato: corpo com exatamente 16384 bytes (o teto do [RequestSizeLimit]) e aceito, em Kestrel real.</summary>
        [Fact]
        public async Task CorpoDeExatos16Kb_NoKestrelReal_Devolve200ComRecebido()
        {
            using PagamentoWebhookKestrelWebFactory fabrica = new PagamentoWebhookKestrelWebFactory();
            fabrica.StartServer();
            using HttpClient cliente = fabrica.CreateClient();
            byte[] corpoNoTeto = new byte[ConstantsValues.TamanhoMaximoCorpoWebhookPagamento];

            using ByteArrayContent conteudo = new ByteArrayContent(corpoNoTeto);
            conteudo.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue(TipoJson);
            using HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, CaminhoAvisoComDataId)
            {
                Content = conteudo
            };
            requisicao.Headers.TryAddWithoutValidation(CabecalhoXSignature, AssinaturaDeTeste);
            requisicao.Headers.TryAddWithoutValidation(CabecalhoXRequestId, RequestIdDeTeste);
            requisicao.Headers.ExpectContinue = true;

            using HttpResponseMessage resposta = await cliente.SendAsync(requisicao);

            string textoResposta = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(textoResposta);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(documento.RootElement.GetProperty(CampoRecebido).GetBoolean());
            Assert.Single(fabrica.Servico.Chamadas);
        }
    }
}
