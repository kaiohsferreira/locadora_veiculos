using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Interfaces;
using AutoVia.Tests.Api;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;

namespace AutoVia.Tests.Avarias
{
    public sealed class AvariaPaginacaoHttpTests
    {
        private const string Rota = "/api/vistorias/14/avarias/paginadas";

        [Fact]
        public async Task VinteETresRegistrosProduzemPaginasPadraoDeVinteETresSemRepetirItens()
        {
            using PaginacaoFactory factory = new PaginacaoFactory();
            factory.Repo.Avarias.Clear();
            for (int id = 23; id >= 1; id--)
            {
                factory.Repo.Avarias.Add(new Avaria { IdVistoria = 14, IdAvaria = id });
            }
            using HttpClient client = factory.CreateClient();
            string token = factory.Token();
            using HttpResponseMessage primeira = await Enviar(client, Rota, token);
            Assert.Equal(HttpStatusCode.OK, primeira.StatusCode);
            using JsonDocument jsonPrimeira = JsonDocument.Parse(await primeira.Content.ReadAsStringAsync());
            int[] idsPrimeira = jsonPrimeira.RootElement.GetProperty("itens").EnumerateArray().Select(x => x.GetProperty("idAvaria").GetInt32()).ToArray();
            Assert.Equal(Enumerable.Range(1, 20), idsPrimeira);
            Assert.Equal(23, jsonPrimeira.RootElement.GetProperty("total").GetInt32());
            Assert.Equal(1, jsonPrimeira.RootElement.GetProperty("pagina").GetInt32());
            Assert.Equal(20, jsonPrimeira.RootElement.GetProperty("tamanhoPagina").GetInt32());
            Assert.Equal(20, factory.Storage.HeadCount);

            using HttpResponseMessage segunda = await Enviar(client, Rota + "?pagina=2", token);
            Assert.Equal(HttpStatusCode.OK, segunda.StatusCode);
            using JsonDocument jsonSegunda = JsonDocument.Parse(await segunda.Content.ReadAsStringAsync());
            int[] idsSegunda = jsonSegunda.RootElement.GetProperty("itens").EnumerateArray().Select(x => x.GetProperty("idAvaria").GetInt32()).ToArray();
            Assert.Equal(new[] { 21, 22, 23 }, idsSegunda);
            Assert.Empty(idsPrimeira.Intersect(idsSegunda));
            Assert.Equal(23, jsonSegunda.RootElement.GetProperty("total").GetInt32());
            Assert.Equal(2, jsonSegunda.RootElement.GetProperty("pagina").GetInt32());
            Assert.Equal(20, jsonSegunda.RootElement.GetProperty("tamanhoPagina").GetInt32());
            Assert.Equal(23, factory.Storage.HeadCount);
        }

        [Fact]
        public async Task PadraoRetornaEnvelopeETamanhoVinte()
        {
            using PaginacaoFactory factory = new PaginacaoFactory();
            using HttpClient client = factory.CreateClient();
            using HttpResponseMessage response = await Enviar(client, Rota, factory.Token());
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            using JsonDocument json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            Assert.Equal(1, json.RootElement.GetProperty("pagina").GetInt32());
            Assert.Equal(20, json.RootElement.GetProperty("tamanhoPagina").GetInt32());
            Assert.Equal(3, json.RootElement.GetProperty("total").GetInt32());
            Assert.Equal(3, json.RootElement.GetProperty("itens").GetArrayLength());
        }

        [Theory]
        [InlineData("?pagina=0")]
        [InlineData("?pagina=-1")]
        [InlineData("?tamanhoPagina=0")]
        [InlineData("?tamanhoPagina=101")]
        [InlineData("?pagina=2147483647&tamanhoPagina=100")]
        [InlineData("?pagina=texto")]
        public async Task FiltroInvalidoResponde400AntesDaAction(string query)
        {
            using PaginacaoFactory factory = new PaginacaoFactory();
            using HttpClient client = factory.CreateClient();
            using HttpResponseMessage response = await Enviar(client, Rota + query, factory.Token());
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
            Assert.Equal(0, factory.Repo.ConsultaCount);
            Assert.Equal(0, factory.Storage.HeadCount);
        }

        [Theory]
        [InlineData(1)]
        [InlineData(100)]
        public async Task LimitesValidosAceitos(int tamanho)
        {
            using PaginacaoFactory factory = new PaginacaoFactory();
            using HttpClient client = factory.CreateClient();
            using HttpResponseMessage response = await Enviar(client, Rota + $"?tamanhoPagina={tamanho}", factory.Token());
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        [Fact]
        public async Task SemToken401ECliente403()
        {
            using PaginacaoFactory factory = new PaginacaoFactory();
            using HttpClient client = factory.CreateClient();
            using HttpResponseMessage anonima = await Enviar(client, Rota, null);
            using HttpResponseMessage cliente = await Enviar(client, Rota, factory.Token(PerfilUsuario.CLIENTE));
            Assert.Equal(HttpStatusCode.Unauthorized, anonima.StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, cliente.StatusCode);
            Assert.Equal(0, factory.Repo.ConsultaCount);
        }

        [Theory]
        [InlineData(false)]
        [InlineData(true)]
        public async Task VistoriaAlheiaOuInexistente404SemStorage(bool alheia)
        {
            using PaginacaoFactory factory = new PaginacaoFactory();
            if (alheia) factory.Repo.IdEmpresa = 2;
            else factory.Repo.Vistorias.Clear();
            using HttpClient client = factory.CreateClient();
            using HttpResponseMessage response = await Enviar(client, Rota, factory.Token());
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            Assert.Equal(0, factory.Storage.HeadCount);
        }

        [Fact]
        public async Task StorageIndisponivel502()
        {
            using PaginacaoFactory factory = new PaginacaoFactory();
            factory.Storage.FalharObterUrl = true;
            using HttpClient client = factory.CreateClient();
            using HttpResponseMessage response = await Enviar(client, Rota, factory.Token());
            Assert.Equal(HttpStatusCode.BadGateway, response.StatusCode);
            string body = await response.Content.ReadAsStringAsync();
            using JsonDocument json = JsonDocument.Parse(body);
            Assert.Equal(Rota, json.RootElement.GetProperty("instance").GetString());
            Assert.Equal(ConstantsMessage.TituloErroIntegracao, json.RootElement.GetProperty("title").GetString());
            foreach (JsonProperty campo in json.RootElement.EnumerateObject())
            {
                if (campo.Name == "instance") continue;
                string valor = campo.Value.GetRawText();
                Assert.DoesNotContain("vistorias/14/avarias/1/foto", valor);
                Assert.DoesNotContain("https://storage", valor);
                Assert.DoesNotContain("storage.example", valor);
                Assert.DoesNotContain("token-ficticio", valor);
            }
        }

        private static async Task<HttpResponseMessage> Enviar(HttpClient client, string rota, string? token)
        {
            using HttpRequestMessage request = new HttpRequestMessage(HttpMethod.Get, rota);
            if (token != null) request.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            return await client.SendAsync(request);
        }

        private sealed class PaginacaoFactory : VeiculoWebFactory
        {
            public FakeAvariaPaginacaoRepository Repo { get; } = AvariaPaginacaoServiceTests.CriarRepositorio();
            public FakeArmazenamentoGateway Storage { get; } = new FakeArmazenamentoGateway();

            public string Token(PerfilUsuario perfil = PerfilUsuario.FUNCIONARIO)
            {
                JwtOptions options = new JwtOptions { Emissor = Emissor, Audiencia = Audiencia, ExpiracaoMinutos = 120, Chave = ChaveJwt };
                TokenService service = new TokenService(options, new FakeLogService());
                return service.GerarToken(perfil, 20, nameof(PaginacaoFactory), perfil == PerfilUsuario.FUNCIONARIO ? CargoFuncionario.ATENDENTE : null, nameof(PaginacaoFactory), false, perfil == PerfilUsuario.FUNCIONARIO ? 1 : null).Token;
            }

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);
                builder.ConfigureTestServices(services =>
                {
                    services.RemoveAll<IAvariaPaginacaoRepository>();
                    services.RemoveAll<IArmazenamentoGateway>();
                    services.AddSingleton<IAvariaPaginacaoRepository>(Repo);
                    services.AddSingleton<IArmazenamentoGateway>(Storage);
                });
            }
        }
    }
}
