using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.MultasLocacao;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Api;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace AutoVia.Tests.MultasLocacao;

public sealed class MultasLocacaoHttpTests : IDisposable
{
    private const string Rota = "/api/locacoes/10/multas";
    private readonly Fabrica _fabrica = new Fabrica();
    private readonly HttpClient _client;
    public MultasLocacaoHttpTests() { _client = _fabrica.CreateClient(); }
    public void Dispose() { _client.Dispose(); _fabrica.Dispose(); }

    [Fact]
    public async Task PostEGet_RetornamContratoCamelCaseENoStore()
    {
        using HttpResponseMessage post = await Enviar(HttpMethod.Post, Token(), "{}");
        Assert.Equal(HttpStatusCode.OK, post.StatusCode);
        Assert.True(post.Headers.CacheControl?.NoStore);
        using JsonDocument json = JsonDocument.Parse(await post.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.GetProperty("simulacao").GetBoolean());
        Assert.Equal("FAKE", json.RootElement.GetProperty("provedor").GetString());
        using HttpResponseMessage get = await Enviar(HttpMethod.Get, Token());
        Assert.Equal(HttpStatusCode.OK, get.StatusCode);
        Assert.True(get.Headers.CacheControl?.NoStore);
        using JsonDocument pagina = JsonDocument.Parse(await get.Content.ReadAsStringAsync());
        Assert.Equal(20, pagina.RootElement.GetProperty("tamanhoPagina").GetInt32());
        Assert.Equal(1, _fabrica.Service.Consultas);
    }

    [Theory]
    [InlineData("{\"placa\":\"ABC1D23\"}")]
    [InlineData("{\"inicioLocal\":\"2026-11-01\"}")]
    [InlineData("[]")]
    [InlineData("null")]
    [InlineData("{malformado")]
    public async Task CorpoDiferenteDeObjetoVazio_400SemServico(string corpo)
    {
        using HttpResponseMessage resposta = await Enviar(HttpMethod.Post, Token(), corpo);
        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("application/problem+json", resposta.Content.Headers.ContentType?.MediaType);
        Assert.Equal(0, _fabrica.Service.Consultas);
    }

    [Fact]
    public async Task SemToken_401()
    {
        using HttpResponseMessage resposta = await Enviar(HttpMethod.Post, null, "{}");
        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        Assert.Equal(0, _fabrica.Service.Consultas);
    }

    [Theory]
    [InlineData(CargoFuncionario.FINANCEIRO)]
    [InlineData(CargoFuncionario.GESTOR_FROTA)]
    [InlineData(CargoFuncionario.VENDEDOR)]
    public async Task CargoSemPermissao_403SemServico(CargoFuncionario cargo)
    {
        _fabrica.Sessao.Situacao.Cargo = cargo;
        using HttpResponseMessage resposta = await Enviar(HttpMethod.Post, Token(cargo), "{}");
        Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        Assert.Equal(0, _fabrica.Service.Consultas);
    }

    [Fact]
    public async Task AdministradorPodeConsultar()
    {
        _fabrica.Sessao.Situacao.Cargo = CargoFuncionario.ADMINISTRADOR;
        using HttpResponseMessage resposta = await Enviar(HttpMethod.Post, Token(CargoFuncionario.ADMINISTRADOR), "{}");
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
    }

    [Theory]
    [InlineData(404)]
    [InlineData(409)]
    [InlineData(502)]
    [InlineData(500)]
    public async Task ExcecoesMapeadas_ProblemDetailsSemStack(int status)
    {
        _fabrica.Service.Falha = status switch
        {
            404 => new NotFoundException(ConstantsMessage.ErroLocacaoNaoEncontrada),
            409 => new BusinessException(ConstantsMessage.ErroMultasLocacaoIdentidade),
            502 => new IntegrationException("MULTAS", ConstantsMessage.ErroMultasConsulta),
            _ => new InvalidOperationException(ConstantsMessage.ErroMultasLocacao)
        };
        using HttpResponseMessage resposta = await Enviar(HttpMethod.Post, Token(), "{}");
        Assert.Equal(status, (int)resposta.StatusCode);
        Assert.Equal("application/problem+json", resposta.Content.Headers.ContentType?.MediaType);
        string body = await resposta.Content.ReadAsStringAsync();
        Assert.DoesNotContain("stackTrace", body);
        using JsonDocument json = JsonDocument.Parse(body);
        Assert.Equal(status, json.RootElement.GetProperty("status").GetInt32());
    }

    [Fact]
    public async Task PaginacaoInvalida_400()
    {
        using HttpRequestMessage request = new HttpRequestMessage(HttpMethod.Get, Rota + "?pagina=0&tamanhoPagina=101");
        request.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, Token());
        using HttpResponseMessage resposta = await _client.SendAsync(request);
        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
    }

    [Fact]
    public async Task Consultar_DecimaPrimeiraChamadaNoMinuto_Devolve429SemChamarOServico()
    {
        for (int chamada = 1; chamada <= ConstantsValues.LimiteConsultaMultasPorMinutoPadrao; chamada++)
        {
            using HttpResponseMessage ok = await Enviar(HttpMethod.Post, Token(), "{}");
            Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        }

        using HttpResponseMessage excedido = await Enviar(HttpMethod.Post, Token(), "{}");

        Assert.Equal(HttpStatusCode.TooManyRequests, excedido.StatusCode);
        using JsonDocument corpo = JsonDocument.Parse(await excedido.Content.ReadAsStringAsync());
        Assert.Equal(ConstantsMessage.ErroLimiteRequisicoes, corpo.RootElement.GetProperty("detail").GetString());
        Assert.Equal(ConstantsValues.LimiteConsultaMultasPorMinutoPadrao, _fabrica.Service.Consultas);
    }

    private string Token(CargoFuncionario cargo = CargoFuncionario.ATENDENTE)
    {
        JwtOptions options = new JwtOptions { Emissor = VeiculoWebFactory.Emissor, Audiencia = VeiculoWebFactory.Audiencia,
            Chave = _fabrica.ChaveJwt, ExpiracaoMinutos = 120 };
        TokenService tokens = new TokenService(options, new FakeLogService());
        return tokens.GerarToken(PerfilUsuario.FUNCIONARIO, 20, "Teste", cargo, "versao-de-teste", false, 1).Token;
    }

    private async Task<HttpResponseMessage> Enviar(HttpMethod method, string? token, string? corpo = null)
    {
        using HttpRequestMessage request = new HttpRequestMessage(method, method == HttpMethod.Post ? Rota + "/consulta" : Rota);
        if (token != null) request.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
        if (corpo != null) request.Content = new StringContent(corpo, Encoding.UTF8, "application/json");
        return await _client.SendAsync(request);
    }

    private sealed class Fabrica : VeiculoWebFactory
    {
        public Servico Service { get; } = new Servico();
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IMultasLocacaoService>();
                services.AddSingleton<IMultasLocacaoService>(Service);
            });
        }
    }

    private sealed class Servico : IMultasLocacaoService
    {
        public int Consultas { get; private set; }
        public Exception? Falha { get; set; }
        public Task<ReturnConsultaMultasLocacaoVO> ConsultarAsync(int idLocacao, CancellationToken cancellationToken = default)
        {
            Consultas++;
            if (Falha != null) throw Falha;
            return Task.FromResult(new ReturnConsultaMultasLocacaoVO { IdLocacao = idLocacao, Provedor = "FAKE", Ambiente = "SANDBOX", Simulacao = true });
        }
        public Task<PaginaVO<ReturnMultaLocacaoVO>> ListarAsync(int idLocacao, FiltroPaginacaoVO filtro)
            => Task.FromResult(new PaginaVO<ReturnMultaLocacaoVO>(new List<ReturnMultaLocacaoVO>(), 0, filtro.Pagina, filtro.TamanhoPagina));
    }
}
