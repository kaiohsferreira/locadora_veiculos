using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Locacoes;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Integrations.Communication.Base;
using AutoVia.Integrations.Communication.Caucao;
using AutoVia.Integrations.Entities;
using AutoVia.Integrations.Helpers;
using AutoVia.Integrations.Helpers.Caucao;
using AutoVia.Integrations.Interfaces;
using AutoVia.Integrations.Services;
using AutoVia.Integrations.Services.Caucao;
using AutoVia.Tests.Api;
using AutoVia.Tests.DocumentosCliente;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Tests.Locacoes;

/// <summary>HTTP e fluxo real Mercado Pago com transporte sintetico: nenhuma rede, banco ou credencial real.</summary>
public sealed class CartaoRetiradaRealTests
{
    private const string Rota = "/api/locacoes/retirada/10/cartao";
    private const string Segredo = "APP_USR-synthetic-private-secret";
    private const string Publica = "APP_USR-synthetic-public-key";
    private const string TokenCartao = "synthetic_card_token_123456";
    private const string TipoJson = "application/json";

    private sealed class Repositorio : FakeLocacaoRepository, ILocacaoRepository
    {
        public Funcionario FuncionarioAtual { get; } = new Funcionario
        {
            IdFuncionario = 20, IdEmpresa = 1, Cargo = CargoFuncionario.ATENDENTE, Ativo = true
        };

        // O copiador historico do fake omite IdEmpresa; este contrato le o funcionario integral apenas nesta suite.
        Task<Funcionario?> ILocacaoRepository.FindActiveFuncionarioByIdAsync(int idFuncionario)
        {
            return Task.FromResult<Funcionario?>(idFuncionario == FuncionarioAtual.IdFuncionario &&
                FuncionarioAtual.Ativo && FuncionarioAtual.DisabledAt == null ? FuncionarioAtual : null);
        }
    }

    private sealed class Transporte : IComunicacaoService
    {
        public List<RequestInfo> Requisicoes { get; } = new List<RequestInfo>();
        public string EstadoFinal { get; set; } = ConstantsCaucao.MercadoPagoStatusCancelado;

        public Task<RequestResponse<T>> SendAsync<T>(RequestInfo request, CancellationToken cancellationToken = default)
        {
            Requisicoes.Add(request);
            bool alteracao = request.Method == HttpMethod.Put;
            string estado = alteracao ? EstadoFinal : ConstantsCaucao.MercadoPagoStatusAutorizado;
            string json = JsonSerializer.Serialize(new
            {
                id = 123456789, status = estado, status_detail = ConstantsCaucao.MercadoPagoDetalhePendenteCaptura,
                transaction_amount = 1200m, external_reference = "CAUCAO-RES-10",
                date_created = "2026-11-29T10:00:00.000-03:00", captured = estado == ConstantsCaucao.MercadoPagoStatusAprovado
            });
            return Task.FromResult(new RequestResponse<T>
            {
                IsSuccess = true, StatusCode = request.Method == HttpMethod.Post ? 201 : 200,
                Data = IntegrationSerializer.Deserialize<T>(json), RawContent = json, Attempts = 1
            });
        }
    }

    private sealed class Fabrica : VeiculoWebFactory
    {
        public Repositorio Locacoes { get; } = new Repositorio();
        public Transporte Comunicacao { get; } = new Transporte();
        public Integration Integracao { get; } = new Integration
        {
            IdIntegration = 1, Codigo = ConstantsIntegration.Pagamento, Nome = ConstantsIntegration.Pagamento,
            Ambiente = AmbienteIntegracao.SANDBOX, BaseUrl = "https://synthetic.invalid", TimeoutMs = 1000, Ativo = true
        };
        public decimal Valor { get; set; } = 1200m;
        public CaucaoGateway Gateway { get; private set; } = null!;

        public Fabrica(Action<Reserva>? alterar = null)
        {
            Integracao.Settings.Add(new IntegrationSetting { Chave = ConstantsCaucao.ChaveProvedor, Valor = ConstantsCaucao.ProvedorMercadoPago });
            Integracao.Settings.Add(new IntegrationSetting { Chave = ConstantsCaucao.ChaveAccessToken, Valor = Segredo, Protegido = true });
            Integracao.Settings.Add(new IntegrationSetting { Chave = ConstantsCaucao.ChavePublica, Valor = Publica });
            Reserva reserva = CriarReserva();
            alterar?.Invoke(reserva);
            Locacoes.Adicionar(reserva);
            Locacoes.Adicionar(new Funcionario { IdFuncionario = 20, Ativo = true });
        }

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureTestServices(services =>
            {
                FakeLogService log = new FakeLogService();
                FakeIntegrationRepository integracoes = new FakeIntegrationRepository();
                integracoes.Add(Integracao);
                IntegrationResolver resolver = new IntegrationResolver(integracoes, new MemoryCache(new MemoryCacheOptions()), log);
                Gateway = new CaucaoGateway(resolver, new ICaucaoProvider[] { new MercadoPagoCaucaoProvider(Comunicacao, log) }, log);
                services.RemoveAll<ILocacaoRepository>();
                services.AddSingleton<ILocacaoRepository>(Locacoes);
                services.RemoveAll<ICaucaoGateway>();
                services.AddSingleton<ICaucaoGateway>(Gateway);
                services.RemoveAll<CaucaoRetiradaOptions>();
                services.AddSingleton(new CaucaoRetiradaOptions(Valor));
                services.RemoveAll<IClienteDocumentoRepository>();
                services.AddSingleton<IClienteDocumentoRepository>(new FakeClienteDocumentoRepository());
                services.RemoveAll<IArmazenamentoGateway>();
                services.AddSingleton<IArmazenamentoGateway>(new FakeArmazenamentoGateway());
            });
        }
    }

    private static Reserva CriarReserva()
    {
        Cliente cliente = new Cliente
        {
            IdCliente = 30, Nome = "Cliente Sintetico", Cpf = "12345678909", Email = "synthetic@example.invalid",
            CnhNumero = "12345678901", CnhCategoria = CategoriaCnh.B, CnhValidade = new DateOnly(2035, 1, 1)
        };
        cliente.Locadoras.Add(new AutoVia.Core.Entities.PgSql.ClienteLocadora { IdClienteLocadora = 1, IdCliente = 30, IdEmpresa = 1, Status = StatusCadastroCliente.APROVADO });
        return new Reserva
        {
            IdReserva = 10, IdCliente = 30, Cliente = cliente, IdVeiculo = 40, Status = StatusReserva.CONFIRMADA,
            DataRetiradaPrevista = new DateTime(2026, 11, 29), DataDevolucaoPrevista = new DateTime(2026, 12, 2), ValorEstimado = 600m,
            Veiculo = new Veiculo
            {
                IdVeiculo = 40, IdEmpresa = 1, IdCategoria = 1, Categoria = new Categoria { IdCategoria = 1, Nome = "SUV" },
                Placa = "ABC1D23", Marca = "Fiat", Modelo = "Toro", Status = StatusVeiculo.RESERVADO, ValorDiaria = 200m,
                Empresa = new Empresa { IdEmpresa = 1, Ativo = true }
            }
        };
    }

    private static string Token(Fabrica fabrica, PerfilUsuario perfil = PerfilUsuario.FUNCIONARIO)
    {
        TokenService servico = new TokenService(new JwtOptions
        {
            Emissor = VeiculoWebFactory.Emissor, Audiencia = VeiculoWebFactory.Audiencia,
            ExpiracaoMinutos = 120, Chave = fabrica.ChaveJwt
        }, new FakeLogService());
        return servico.GerarToken(perfil, 20, "Funcionario Sintetico", CargoFuncionario.ADMINISTRADOR,
            "versao-de-teste", false, perfil == PerfilUsuario.FUNCIONARIO ? 1 : null).Token;
    }

    private static async Task<HttpResponseMessage> Enviar(HttpClient cliente, string? token, string rota = Rota, string? corpo = null)
    {
        using HttpRequestMessage request = new HttpRequestMessage(corpo == null ? HttpMethod.Get : HttpMethod.Post, rota);
        if (token != null) request.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
        if (corpo != null) request.Content = new StringContent(corpo, Encoding.UTF8, TipoJson);
        return await cliente.SendAsync(request);
    }

    [Theory]
    [InlineData(CargoFuncionario.ATENDENTE)]
    [InlineData(CargoFuncionario.ADMINISTRADOR)]
    public async Task Configuracao200SomenteTresCamposPublicosSemCache(CargoFuncionario cargo)
    {
        using Fabrica fabrica = new Fabrica();
        fabrica.Sessao.Situacao.Cargo = cargo;
        fabrica.Locacoes.FuncionarioAtual.Cargo = cargo;
        using HttpClient cliente = fabrica.CreateClient();
        using HttpResponseMessage resposta = await Enviar(cliente, Token(fabrica));
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        Assert.True(resposta.Headers.CacheControl?.NoStore);
        string json = await resposta.Content.ReadAsStringAsync();
        using JsonDocument documento = JsonDocument.Parse(json);
        Assert.Equal(3, documento.RootElement.EnumerateObject().Count());
        Assert.Equal(Publica, documento.RootElement.GetProperty("chavePublica").GetString());
        Assert.Equal(ConstantsCaucao.ProvedorMercadoPago, documento.RootElement.GetProperty("provedor").GetString());
        Assert.False(documento.RootElement.GetProperty("modoSimulacao").GetBoolean());
        Assert.DoesNotContain(Segredo, json);
        Assert.DoesNotContain("synthetic@example.invalid", json);
        Assert.Empty(fabrica.Comunicacao.Requisicoes);
        Assert.Equal(0, fabrica.Locacoes.ChamadasStartFromReserva);
        using HttpResponseMessage contexto = await Enviar(cliente, Token(fabrica), "/api/locacoes/retirada/10");
        string contextoJson = await contexto.Content.ReadAsStringAsync();
        using JsonDocument retirada = JsonDocument.Parse(contextoJson);
        Assert.True(retirada.RootElement.GetProperty("caucaoDisponivel").GetBoolean());
        Assert.False(retirada.RootElement.GetProperty("caucaoModoSimulacao").GetBoolean());
        Assert.DoesNotContain(Publica, contextoJson);
        Assert.DoesNotContain(ConstantsCaucao.ProvedorMercadoPago, contextoJson);
    }

    [Theory]
    [InlineData("anonimo", 401)]
    [InlineData("cliente", 403)]
    [InlineData("cargo", 403)]
    [InlineData("sessaoInativa", 401)]
    public async Task PoliticasRecusamSemCacheAntesDoGateway(string caso, int status)
    {
        using Fabrica fabrica = new Fabrica();
        if (caso == "cargo") fabrica.Sessao.Situacao.Cargo = CargoFuncionario.VENDEDOR;
        if (caso == "sessaoInativa") fabrica.Sessao.Situacao.Ativo = false;
        using HttpClient cliente = fabrica.CreateClient();
        using HttpResponseMessage resposta = await Enviar(cliente, caso == "anonimo" ? null : Token(fabrica, caso == "cliente" ? PerfilUsuario.CLIENTE : PerfilUsuario.FUNCIONARIO));
        Assert.Equal(status, (int)resposta.StatusCode);
        Assert.True(resposta.Headers.CacheControl?.NoStore);
        Assert.Empty(fabrica.Comunicacao.Requisicoes);
    }

    [Theory]
    [InlineData("ausente", 404)]
    [InlineData("tenant", 404)]
    [InlineData("reservaInativa", 404)]
    [InlineData("clienteInativo", 404)]
    [InlineData("veiculoInativo", 404)]
    [InlineData("empresaInativa", 404)]
    [InlineData("statusReserva", 409)]
    [InlineData("statusVeiculo", 409)]
    [InlineData("cadastro", 409)]
    [InlineData("semCaucao", 409)]
    [InlineData("jaAberta", 409)]
    [InlineData("funcionarioTenant", 409)]
    [InlineData("funcionarioInativo", 409)]
    public async Task InelegivelNaoResolveConfiguracaoNemChamaTransporte(string caso, int status)
    {
        using Fabrica fabrica = new Fabrica(reserva =>
        {
            if (caso == "tenant") reserva.Veiculo.IdEmpresa = 2;
            if (caso == "reservaInativa") reserva.Disable();
            if (caso == "clienteInativo") reserva.Cliente.Disable();
            if (caso == "veiculoInativo") reserva.Veiculo.Disable();
            if (caso == "empresaInativa") reserva.Veiculo.Empresa.Ativo = false;
            if (caso == "statusReserva") reserva.Status = StatusReserva.CANCELADA;
            if (caso == "statusVeiculo") reserva.Veiculo.Status = StatusVeiculo.DISPONIVEL;
            if (caso == "cadastro") reserva.Cliente.Locadoras[0].Status = StatusCadastroCliente.PENDENTE;
        });
        // Configuracao quebrada prova que a recusa ocorre antes de resolver o gateway (senao seria 502).
        fabrica.Integracao.Settings.Clear();
        if (caso == "semCaucao") fabrica.Valor = 0m;
        if (caso == "funcionarioTenant") fabrica.Locacoes.FuncionarioAtual.IdEmpresa = 2;
        if (caso == "funcionarioInativo") fabrica.Locacoes.FuncionarioAtual.Ativo = false;
        if (caso == "jaAberta") fabrica.Locacoes.Adicionar(new Locacao { IdLocacao = 1, IdReserva = 10 });
        using HttpClient cliente = fabrica.CreateClient();
        using HttpResponseMessage resposta = await Enviar(cliente, Token(fabrica), caso == "ausente" ? "/api/locacoes/retirada/999/cartao" : Rota);
        Assert.Equal(status, (int)resposta.StatusCode);
        Assert.True(resposta.Headers.CacheControl?.NoStore);
        Assert.DoesNotContain(Segredo, await resposta.Content.ReadAsStringAsync());
        Assert.Empty(fabrica.Comunicacao.Requisicoes);
    }

    [Theory]
    [InlineData("access_token")]
    [InlineData("public_key")]
    [InlineData("publicaIgualSegredo")]
    public async Task ConfiguracaoInvalida502SemCacheNemSegredos(string caso)
    {
        using Fabrica fabrica = new Fabrica();
        IntegrationSetting setting = fabrica.Integracao.Settings.Single(x => x.Chave == (caso == "publicaIgualSegredo" ? ConstantsCaucao.ChavePublica : caso));
        setting.Valor = caso == "publicaIgualSegredo" ? Segredo : ConstantsValues.MarcadorValorNaoDefinido;
        using HttpClient cliente = fabrica.CreateClient();
        using HttpResponseMessage resposta = await Enviar(cliente, Token(fabrica));
        Assert.Equal(HttpStatusCode.BadGateway, resposta.StatusCode);
        Assert.True(resposta.Headers.CacheControl?.NoStore);
        Assert.DoesNotContain(Segredo, await resposta.Content.ReadAsStringAsync());
        Assert.Empty(fabrica.Comunicacao.Requisicoes);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RetiradaMercadoPagoRealGravaCaucaoSemCapturaEDepoisPermiteCapturarOuCancelar(bool capturar)
    {
        using Fabrica fabrica = new Fabrica();
        using HttpClient cliente = fabrica.CreateClient();
        string corpo = JsonSerializer.Serialize(new { idReserva = 10, caucaoTokenCartao = TokenCartao, caucaoMetodoPagamentoId = "visa" });
        using HttpResponseMessage resposta = await Enviar(cliente, Token(fabrica), "/api/locacoes", corpo);
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        Locacao locacao = Assert.Single(fabrica.Locacoes.LocacoesGravadas());
        Pagamento pagamento = Assert.Single(locacao.Pagamentos);
        Assert.Equal(TipoPagamento.CAUCAO, pagamento.Tipo);
        Assert.Equal(StatusPagamento.PENDENTE, pagamento.Status);
        Assert.Equal(1200m, pagamento.Valor);
        Assert.Equal(locacao.IdLocacao, pagamento.IdLocacao);
        Assert.Null(pagamento.IdVenda);
        Assert.Equal("123456789", pagamento.IdTransacao);
        RequestInfo autorizacao = fabrica.Comunicacao.Requisicoes.First();
        Assert.Equal(HttpMethod.Post, autorizacao.Method);
        string payload = IntegrationSerializer.Serialize(autorizacao.Body);
        using JsonDocument json = JsonDocument.Parse(payload);
        Assert.False(json.RootElement.GetProperty("capture").GetBoolean());
        Assert.Equal(1200m, json.RootElement.GetProperty("transaction_amount").GetDecimal());
        Assert.Equal(TokenCartao, json.RootElement.GetProperty("token").GetString());
        Assert.DoesNotContain(fabrica.Comunicacao.Requisicoes, x => x.Method == HttpMethod.Put);
        fabrica.Comunicacao.EstadoFinal = capturar ? ConstantsCaucao.MercadoPagoStatusAprovado : ConstantsCaucao.MercadoPagoStatusCancelado;
        CaucaoResultado resultado = capturar
            ? await fabrica.Gateway.CapturarAsync(pagamento.IdTransacao!, null)
            : await fabrica.Gateway.CancelarAsync(pagamento.IdTransacao!);
        Assert.Equal(capturar ? CaucaoStatus.CAPTURADA : CaucaoStatus.CANCELADA, resultado.Status);
        Assert.Single(fabrica.Comunicacao.Requisicoes, x => x.Method == HttpMethod.Put);
    }

    [Theory]
    [InlineData("FAKE-APROVADO")]
    [InlineData("fake-recUSADO")]
    public async Task TokenFakeNuncaChegaAoHttpMercadoPago(string token)
    {
        using Fabrica fabrica = new Fabrica();
        using HttpClient cliente = fabrica.CreateClient();
        string corpo = JsonSerializer.Serialize(new { idReserva = 10, caucaoTokenCartao = token, caucaoMetodoPagamentoId = "visa" });
        using HttpResponseMessage resposta = await Enviar(cliente, Token(fabrica), "/api/locacoes", corpo);
        Assert.Equal(HttpStatusCode.Conflict, resposta.StatusCode);
        Assert.Empty(fabrica.Comunicacao.Requisicoes);
        Assert.Empty(fabrica.Locacoes.LocacoesGravadas());
    }
}
