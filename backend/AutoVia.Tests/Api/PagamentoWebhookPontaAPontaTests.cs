using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Communication.Pix;
using AutoVia.Integrations.Entities;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Pix;
using AutoVia.Integrations.Interfaces;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Globalization;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Ponte de ponta a ponta do aviso do Mercado Pago (P7-BE-03, RF-33; contrato pagamento-webhook v1): a ROTA real, o pipeline
    /// real e o PagamentoWebhookService REAL. Trocados por fakes que ja existem: so o gateway do PIX (FakePixGateway), o
    /// repositorio de pagamento (FakePagamentoRepository) e o repositorio de integracao (FakeIntegrationRepository, com o
    /// resolvedor real por cima). Prova que um aviso com assinatura valida baixa a cobranca pela rota, e que um aviso com o v1
    /// adulterado responde 401 sem consultar o provedor e sem tocar na cobranca. Sem PostgreSQL e sem rede externa.
    /// </summary>
    public class PagamentoWebhookPontaAPontaTests
    {
        private const string CaminhoAviso = "/api/pagamentos/webhook/mercadopago";
        private const string CaminhoAvisoComDataId = CaminhoAviso + "?data.id=123456789&type=payment";
        private const string CabecalhoXSignature = "x-signature";
        private const string CabecalhoXRequestId = "x-request-id";
        private const string FormatoAssinatura = "{0}={1},{2}={3}";
        private const string TipoJson = "application/json";
        private const string TipoProblema = "application/problem+json";
        private const string CampoRecebido = "recebido";
        private const string CampoDetail = "detail";
        private const string CorpoVazio = "{}";
        private const string SegredoDoTeste = "segredo-de-teste-ponta-a-ponta";
        private const string IdProvedor = "123456789";
        private const string ReferenciaDaCobranca = "PAG-12";
        private const string RequestIdDoTeste = "req-ponta-1";
        private const string TsDoTeste = "1798761600";
        private const int IdCobranca = 12;
        private const int IdLocacao = 1;
        private const int IdCliente = 7;
        private const decimal ValorDaCobranca = 395.60m;
        private static readonly DateTime AgoraDoTeste = new DateTime(2026, 11, 30, 10, 0, 0);
        private static readonly DateTime PagoEmDoTeste = new DateTime(2026, 11, 30, 9, 15, 0);

        /// <summary>Servidor de ponta a ponta: o WebApplicationFactory de PagamentoWebhookHttpTests com o servico REAL e os tres fakes.</summary>
        public sealed class PontaAPontaWebFactory : PagamentoWebhookHttpTests.PagamentoWebhookWebFactory
        {
            public PontaAPontaWebFactory() : base(null, true)
            {
            }

            /// <summary>Repositorio de cobrancas de mentira: a cobranca do teste fica aqui, e o teste le o estado dela depois do aviso.</summary>
            public FakePagamentoRepository Repositorio { get; } = new FakePagamentoRepository();

            /// <summary>Gateway do PIX de mentira: a consulta devolve o que o teste prepara, e as chamadas ficam registradas.</summary>
            public FakePixGateway Gateway { get; } = new FakePixGateway { Agora = AgoraDoTeste };

            /// <summary>Repositorio de integracao de mentira: guarda a integracao PAGAMENTO com o webhook_secret do teste.</summary>
            public FakeIntegrationRepository Integracoes { get; } = new FakeIntegrationRepository();

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);

                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IPagamentoRepository>();
                    services.AddSingleton<IPagamentoRepository>(Repositorio);
                    services.RemoveAll<IPixGateway>();
                    services.AddSingleton<IPixGateway>(Gateway);
                    services.RemoveAll<IIntegrationRepository>();
                    services.AddSingleton<IIntegrationRepository>(Integracoes);
                });
            }
        }

        private static Integration CriarIntegracao(string segredo)
        {
            Integration integration = new Integration
            {
                IdIntegration = 1,
                Codigo = ConstantsIntegration.Pagamento,
                Nome = "Pagamento",
                Ambiente = AmbienteIntegracao.PRODUCAO,
                BaseUrl = "https://sandbox.exemplo.com.br",
                TimeoutMs = 15000,
                Ativo = true
            };

            integration.Settings.Add(new IntegrationSetting { Chave = ConstantsWebhookPix.ChaveWebhookSecret, Valor = segredo, Protegido = true });

            return integration;
        }

        /// <summary>Semeia a cobranca PIX PENDENTE de uma locacao do cliente, com o id do provedor gravado (o mesmo que o aviso informa).</summary>
        private static Pagamento SemearCobranca(FakePagamentoRepository repositorio)
        {
            Locacao locacao = new Locacao { IdLocacao = IdLocacao, IdCliente = IdCliente };
            repositorio.Locacoes.Add(locacao);

            Pagamento cobranca = new Pagamento
            {
                IdPagamento = IdCobranca,
                IdLocacao = locacao.IdLocacao,
                Tipo = TipoPagamento.DIARIA,
                Valor = ValorDaCobranca,
                DataVencimento = new DateOnly(2026, 11, 22),
                Status = StatusPagamento.PENDENTE,
                IdTransacao = IdProvedor,
                Locacao = locacao
            };
            repositorio.Pagamentos.Add(cobranca);

            return cobranca;
        }

        /// <summary>Resposta do provedor para a consulta do aviso: aprovada, com a referencia, o valor e a data de aprovacao do teste.</summary>
        private static PixCobrancaResultado ResultadoAprovado()
        {
            return new PixCobrancaResultado
            {
                IdentificadorProvedor = IdProvedor,
                ReferenciaExterna = ReferenciaDaCobranca,
                Valor = ValorDaCobranca,
                Status = PixStatusCobranca.PAGA,
                PagoEm = PagoEmDoTeste
            };
        }

        /// <summary>HMAC do manifesto do aviso (id do pagamento, x-request-id e ts), pelo segredo, como o Mercado Pago manda.</summary>
        private static string V1Correto(string segredo)
        {
            AssinaturaWebhookMercadoPago.PartesAssinatura partes = new AssinaturaWebhookMercadoPago.PartesAssinatura(TsDoTeste, string.Empty, RequestIdDoTeste);
            string manifesto = AssinaturaWebhookMercadoPago.MontarManifesto(partes, IdProvedor);

            return HmacSignature.ComputeHex(manifesto, segredo);
        }

        /// <summary>Valor do cabecalho x-signature com o v1 informado (ts = o do teste).</summary>
        private static string Cabecalho(string v1)
        {
            return string.Format(CultureInfo.InvariantCulture, FormatoAssinatura, ConstantsWebhookPix.ParTs, TsDoTeste, ConstantsWebhookPix.ParV1, v1);
        }

        private static HttpRequestMessage MontarAviso(string xSignature)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Post, CaminhoAvisoComDataId)
            {
                Content = new StringContent(CorpoVazio, Encoding.UTF8, TipoJson)
            };
            requisicao.Headers.TryAddWithoutValidation(CabecalhoXSignature, xSignature);
            requisicao.Headers.TryAddWithoutValidation(CabecalhoXRequestId, RequestIdDoTeste);

            return requisicao;
        }

        [Fact]
        public async Task AvisoComAssinaturaValidaEProvedorAprovou_Responde200EBaixaACobrancaPelaRota()
        {
            using PontaAPontaWebFactory fabrica = new PontaAPontaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Integracoes.Add(CriarIntegracao(SegredoDoTeste));
            Pagamento cobranca = SemearCobranca(fabrica.Repositorio);
            fabrica.Gateway.RespostaConsulta = _ => ResultadoAprovado();

            using HttpRequestMessage requisicao = MontarAviso(Cabecalho(V1Correto(SegredoDoTeste)));
            using HttpResponseMessage resposta = await cliente.SendAsync(requisicao);

            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);
            DateOnly? dataEsperada = DateOnly.FromDateTime(PagoEmDoTeste);
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(documento.RootElement.GetProperty(CampoRecebido).GetBoolean());
            Assert.Equal(StatusPagamento.PAGO, cobranca.Status);
            Assert.Equal(ConstantsValues.FormaPix, cobranca.Forma);
            Assert.Equal(dataEsperada, cobranca.DataPagamento);
            Assert.Equal(1, fabrica.Repositorio.BaixasPorAviso);
            Assert.Single(fabrica.Gateway.Consultas);
        }

        [Fact]
        public async Task MesmoAvisoComUmCaractereDoV1Trocado_Responde401SemConsultarEACobrancaNaoMuda()
        {
            using PontaAPontaWebFactory fabrica = new PontaAPontaWebFactory();
            using HttpClient cliente = fabrica.CreateClient();
            fabrica.Integracoes.Add(CriarIntegracao(SegredoDoTeste));
            Pagamento cobranca = SemearCobranca(fabrica.Repositorio);
            fabrica.Gateway.RespostaConsulta = _ => ResultadoAprovado();
            string v1 = V1Correto(SegredoDoTeste);
            string v1Adulterado = (v1[0] == '0' ? "1" : "0") + v1.Substring(1);

            using HttpRequestMessage requisicao = MontarAviso(Cabecalho(v1Adulterado));
            using HttpResponseMessage resposta = await cliente.SendAsync(requisicao);

            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument problema = JsonDocument.Parse(texto);
            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.Equal(TipoProblema, resposta.Content.Headers.ContentType?.MediaType);
            Assert.Equal(ConstantsMessage.ErroWebhookPagamentoAssinaturaInvalida, problema.RootElement.GetProperty(CampoDetail).GetString());
            Assert.Empty(fabrica.Gateway.Consultas);
            Assert.Equal(0, fabrica.Repositorio.BaixasPorAviso);
            Assert.Equal(StatusPagamento.PENDENTE, cobranca.Status);
        }
    }
}
