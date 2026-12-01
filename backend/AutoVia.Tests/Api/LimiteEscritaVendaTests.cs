using AutoVia.Api.Controllers;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Globalization;
using System.Net;
using System.Reflection;
using System.Text;
using System.Text.Json;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Politica de limite por IP da escrita da venda (AutoViaEscritaVendas, D1 de 30/11/2026): so Efetivar e AlterarDocumentacao
    /// tem o atributo; o padrao e 30 por minuto, e com o limite configurado em 2 a terceira escrita responde 429 em problem+json,
    /// antes da autenticacao. As escritas das duas rotas dividem o mesmo contador, e as leituras da venda nao gastam o limite.
    /// </summary>
    public sealed class LimiteEscritaVendaTests
    {
        private const string RotaEfetivar = "/api/vendas";
        private const string RotaDocumentacao = "/api/vendas/1/documentacao";
        private const string RotaLeitura = "/api/vendas/negociacoes";
        private const string TipoJson = "application/json";
        private const string CorpoVazio = "{}";
        private const int LimiteConfigurado = 2;
        private const int LimitePadrao = 30;
        private const string CampoTitle = "title";
        private const string CampoDetail = "detail";

        /// <summary>Servidor de teste com a chave de limite da escrita da venda em 2.</summary>
        private sealed class AutenticacaoWebFactoryLimiteVenda : AutenticacaoWebFactory
        {
            protected override void AjustarConfiguracao(Dictionary<string, string?> valores)
            {
                valores[ConstantsValues.ChaveLimiteEscritaVendas] = LimiteConfigurado.ToString(CultureInfo.InvariantCulture);
            }
        }

        /// <summary>Servidor de teste com a chave informada. Valor nulo sobrepoe a configuracao e cai no padrao do LerLimite.</summary>
        private sealed class LimiteVendaWebFactory : AutenticacaoWebFactory
        {
            private readonly string? _valorLimite;

            public LimiteVendaWebFactory(string? valorLimite)
            {
                _valorLimite = valorLimite;
            }

            protected override void AjustarConfiguracao(Dictionary<string, string?> valores)
            {
                valores[ConstantsValues.ChaveLimiteEscritaVendas] = _valorLimite;
            }
        }

        [Fact]
        public void SoEfetivarEAlterarDocumentacaoTemOLimiteDeEscrita()
        {
            EnableRateLimitingAttribute? efetivar = typeof(VendaController).GetMethod(nameof(VendaController.Efetivar))!.GetCustomAttribute<EnableRateLimitingAttribute>();
            EnableRateLimitingAttribute? documentacao = typeof(VendaController).GetMethod(nameof(VendaController.AlterarDocumentacao))!.GetCustomAttribute<EnableRateLimitingAttribute>();

            Assert.NotNull(efetivar);
            Assert.Equal(ConstantsValues.PoliticaLimiteEscritaVendas, efetivar!.PolicyName);
            Assert.NotNull(documentacao);
            Assert.Equal(ConstantsValues.PoliticaLimiteEscritaVendas, documentacao!.PolicyName);
            Assert.Null(typeof(VendaController).GetMethod(nameof(VendaController.GetNegociacoes))!.GetCustomAttribute<EnableRateLimitingAttribute>());
            Assert.Null(typeof(VendaController).GetMethod(nameof(VendaController.GetResumo))!.GetCustomAttribute<EnableRateLimitingAttribute>());
            Assert.Null(typeof(VendaController).GetMethod(nameof(VendaController.GetById))!.GetCustomAttribute<EnableRateLimitingAttribute>());
        }

        [Fact]
        public void PoliticaEChaveEPadraoDoContrato()
        {
            Assert.Equal("AutoViaEscritaVendas", ConstantsValues.PoliticaLimiteEscritaVendas);
            Assert.Equal("Vendas:LimiteEscritaPorMinuto", ConstantsValues.ChaveLimiteEscritaVendas);
            Assert.Equal(LimitePadrao, ConstantsValues.LimiteEscritaVendasPorMinutoPadrao);
        }

        [Fact]
        public void EfetivarEAlterarDocumentacaoDeclaramORetorno429()
        {
            Assert.Contains(typeof(VendaController).GetMethod(nameof(VendaController.Efetivar))!.GetCustomAttributes<ProducesResponseTypeAttribute>(),
                atributo => atributo.StatusCode == StatusCodes.Status429TooManyRequests);
            Assert.Contains(typeof(VendaController).GetMethod(nameof(VendaController.AlterarDocumentacao))!.GetCustomAttributes<ProducesResponseTypeAttribute>(),
                atributo => atributo.StatusCode == StatusCodes.Status429TooManyRequests);
        }

        [Fact]
        public async Task TerceiraEscritaComLimiteDeDois_Devolve429ComAMensagemDoLimite()
        {
            using AutenticacaoWebFactoryLimiteVenda fabrica = new AutenticacaoWebFactoryLimiteVenda();
            using HttpClient cliente = fabrica.CreateClient();

            for (int i = 0; i < LimiteConfigurado; i++)
            {
                using HttpResponseMessage dentro = await cliente.PostAsync(RotaEfetivar, new StringContent(CorpoVazio, Encoding.UTF8, TipoJson));
                Assert.NotEqual(HttpStatusCode.TooManyRequests, dentro.StatusCode);
            }

            using HttpResponseMessage estourado = await cliente.PostAsync(RotaEfetivar, new StringContent(CorpoVazio, Encoding.UTF8, TipoJson));
            string texto = await estourado.Content.ReadAsStringAsync();

            Assert.Equal(HttpStatusCode.TooManyRequests, estourado.StatusCode);
            Assert.Equal("application/problem+json", estourado.Content.Headers.ContentType?.MediaType);

            using JsonDocument documento = JsonDocument.Parse(texto);
            Assert.Equal(ConstantsMessage.TituloLimiteRequisicoes, documento.RootElement.GetProperty(CampoTitle).GetString());
            Assert.Equal(ConstantsMessage.ErroLimiteRequisicoes, documento.RootElement.GetProperty(CampoDetail).GetString());
        }

        [Fact]
        public async Task EscritasDasDuasRotas_DividemOMesmoContador()
        {
            using AutenticacaoWebFactoryLimiteVenda fabrica = new AutenticacaoWebFactoryLimiteVenda();
            using HttpClient cliente = fabrica.CreateClient();

            using HttpResponseMessage efetivacao = await cliente.PostAsync(RotaEfetivar, new StringContent(CorpoVazio, Encoding.UTF8, TipoJson));
            using HttpRequestMessage requisicaoDocumentacao = new HttpRequestMessage(HttpMethod.Patch, RotaDocumentacao)
            {
                Content = new StringContent(CorpoVazio, Encoding.UTF8, TipoJson)
            };
            using HttpResponseMessage documentacao = await cliente.SendAsync(requisicaoDocumentacao);
            using HttpResponseMessage terceira = await cliente.PostAsync(RotaEfetivar, new StringContent(CorpoVazio, Encoding.UTF8, TipoJson));

            Assert.NotEqual(HttpStatusCode.TooManyRequests, efetivacao.StatusCode);
            Assert.NotEqual(HttpStatusCode.TooManyRequests, documentacao.StatusCode);
            Assert.Equal(HttpStatusCode.TooManyRequests, terceira.StatusCode);
        }

        [Fact]
        public async Task LeituraDaVenda_NaoGastaOLimiteDeEscrita()
        {
            using AutenticacaoWebFactoryLimiteVenda fabrica = new AutenticacaoWebFactoryLimiteVenda();
            using HttpClient cliente = fabrica.CreateClient();

            for (int i = 0; i < LimiteConfigurado + 2; i++)
            {
                using HttpResponseMessage leitura = await cliente.GetAsync(RotaLeitura);
                Assert.NotEqual(HttpStatusCode.TooManyRequests, leitura.StatusCode);
            }
        }

        [Theory]
        [InlineData(null)]
        [InlineData("0")]
        [InlineData("-5")]
        public async Task ChaveAusenteZeroOuNegativa_CaiNoPadraoDe30(string? valorConfigurado)
        {
            using LimiteVendaWebFactory fabrica = new LimiteVendaWebFactory(valorConfigurado);
            using HttpClient cliente = fabrica.CreateClient();

            for (int i = 0; i < LimitePadrao; i++)
            {
                using HttpResponseMessage dentro = await cliente.PostAsync(RotaEfetivar, new StringContent(CorpoVazio, Encoding.UTF8, TipoJson));
                Assert.NotEqual(HttpStatusCode.TooManyRequests, dentro.StatusCode);
            }

            using HttpResponseMessage estourado = await cliente.PostAsync(RotaEfetivar, new StringContent(CorpoVazio, Encoding.UTF8, TipoJson));

            Assert.Equal(HttpStatusCode.TooManyRequests, estourado.StatusCode);
        }
    }
}
