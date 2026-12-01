using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Options;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes HTTP da tela 10 (GET /api/painel/custo-resultado-frota, lote 4 de 30/11/2026) com o servidor em memoria e os
    /// repositorios trocados por fakes: 401 sem token; 403 para cliente e para os cargos fora de GESTOR_FROTA e ADMINISTRADOR;
    /// 200 para GESTOR_FROTA com os valores nulos e para ADMINISTRADOR com todos; 400 para periodo so com uma data, invertido e
    /// acima de 366 dias; 366 dias passa; sem datas vale o padrao; cabecalho no-store. Nenhum PostgreSQL e acessado.
    /// </summary>
    public class CustoResultadoFrotaHttpTests : IDisposable
    {
        private const string Rota = "/api/painel/custo-resultado-frota";
        private const string PeriodoCompleto = "?de=2026-11-01&ate=2026-11-21";
        private const string PeriodoSoDe = "?de=2026-11-01";
        private const string PeriodoSoAte = "?ate=2026-11-21";
        private const string PeriodoInvertido = "?de=2026-11-21&ate=2026-11-01";
        private const string PeriodoAcimaDe366Dias = "?de=2026-01-01&ate=2027-01-03";
        private const string PeriodoDe366Dias = "?de=2026-01-01&ate=2027-01-02";
        private const string PeriodoNoPisoDoCalendario = "?de=0001-01-01&ate=0001-01-02";
        private const string MediaProblema = "application/problem+json";
        private const string VersaoSessaoDeTeste = "versao-de-teste";
        private const string NomeDetail = "detail";
        private const string NomeFaturamento = "faturamento";
        private const string NomeFaturamentoStr = "faturamentoStr";
        private const string NomeCustoTotal = "custoTotal";
        private const string NomeDuracaoMedia = "duracaoMediaDiarias";
        private const string NomeDuracaoMediaStr = "duracaoMediaDiariasStr";
        private const string NomeDeStr = "deStr";
        private const string NomeAteStr = "ateStr";
        private const int IdFuncionarioDoTeste = 9;
        private const int IdClienteDoTeste = 7;
        private const int EmpresaDoTeste = 1;

        private readonly CustoResultadoFrotaWebFactory _fabrica;
        private readonly HttpClient _cliente;

        public CustoResultadoFrotaHttpTests()
        {
            _fabrica = new CustoResultadoFrotaWebFactory();
            DefinirCargo(CargoFuncionario.GESTOR_FROTA);
            _cliente = _fabrica.CreateClient();
        }

        public void Dispose()
        {
            _cliente.Dispose();
            _fabrica.Dispose();
        }

        private void DefinirCargo(CargoFuncionario cargo)
        {
            _fabrica.Sessao.Situacao = new SessaoSituacaoVO
            {
                Ativo = true,
                IdEmpresa = EmpresaDoTeste,
                Cargo = cargo,
                EmpresaAtiva = true,
                EmpresaOperadora = false
            };
        }

        private string GerarToken(PerfilUsuario perfil, CargoFuncionario? cargo, int idUsuario)
        {
            JwtOptions opcoes = new JwtOptions
            {
                Emissor = CustoResultadoFrotaWebFactory.Emissor,
                Audiencia = CustoResultadoFrotaWebFactory.Audiencia,
                ExpiracaoMinutos = 120,
                Chave = _fabrica.ChaveJwt
            };

            TokenService tokens = new TokenService(opcoes, new FakeLogService());

            return tokens.GerarToken(perfil, idUsuario, "Usuario de teste", cargo, VersaoSessaoDeTeste, false, EmpresaDoTeste).Token;
        }

        private string TokenDoCargo(CargoFuncionario cargo)
        {
            return GerarToken(PerfilUsuario.FUNCIONARIO, cargo, IdFuncionarioDoTeste);
        }

        private string TokenDoCliente()
        {
            return GerarToken(PerfilUsuario.CLIENTE, null, IdClienteDoTeste);
        }

        private static HttpRequestMessage Requisicao(string url, string? token)
        {
            HttpRequestMessage requisicao = new HttpRequestMessage(HttpMethod.Get, url);

            if (!string.IsNullOrEmpty(token))
            {
                requisicao.Headers.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
            }

            return requisicao;
        }

        private static async Task<JsonElement> LerJsonAsync(HttpResponseMessage resposta)
        {
            string texto = await resposta.Content.ReadAsStringAsync();
            using JsonDocument documento = JsonDocument.Parse(texto);

            return documento.RootElement.Clone();
        }

        [Fact]
        public async Task SemToken_Devolve401ProblemJson()
        {
            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoCompleto, null));

            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        [Fact]
        public async Task Cliente_Devolve403Problem()
        {
            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoCompleto, TokenDoCliente()));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
            Assert.Equal(MediaProblema, resposta.Content.Headers.ContentType?.MediaType);
        }

        [Theory]
        [InlineData(CargoFuncionario.ATENDENTE)]
        [InlineData(CargoFuncionario.VENDEDOR)]
        [InlineData(CargoFuncionario.FINANCEIRO)]
        [InlineData(CargoFuncionario.ADMINISTRATIVO)]
        public async Task CargoFora_DaPolitica_Devolve403(CargoFuncionario cargo)
        {
            DefinirCargo(cargo);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoCompleto, TokenDoCargo(cargo)));

            Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
        }

        [Fact]
        public async Task GestorDeFrota_Devolve200_ComOsCamposDeValorNulos()
        {
            DefinirCargo(CargoFuncionario.GESTOR_FROTA);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoCompleto, TokenDoCargo(CargoFuncionario.GESTOR_FROTA)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(JsonValueKind.Null, corpo.GetProperty(NomeFaturamento).ValueKind);
            Assert.Equal(string.Empty, corpo.GetProperty(NomeFaturamentoStr).GetString());
            Assert.Equal(100m, corpo.GetProperty(NomeCustoTotal).GetDecimal());
        }

        [Fact]
        public async Task Administrador_Devolve200_ComTodosOsValores()
        {
            DefinirCargo(CargoFuncionario.ADMINISTRADOR);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoCompleto, TokenDoCargo(CargoFuncionario.ADMINISTRADOR)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(JsonValueKind.Number, corpo.GetProperty(NomeFaturamento).ValueKind);
            Assert.Equal(100m, corpo.GetProperty(NomeFaturamento).GetDecimal());
            Assert.False(string.IsNullOrEmpty(corpo.GetProperty(NomeFaturamentoStr).GetString()));
        }

        [Fact]
        public async Task Administrador_RecebeADuracaoMedia_ComONumeroEOTexto()
        {
            DefinirCargo(CargoFuncionario.ADMINISTRADOR);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoCompleto, TokenDoCargo(CargoFuncionario.ADMINISTRADOR)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(JsonValueKind.Number, corpo.GetProperty(NomeDuracaoMedia).ValueKind);
            Assert.Equal(4.0m, corpo.GetProperty(NomeDuracaoMedia).GetDecimal());
            Assert.Equal("4,0", corpo.GetProperty(NomeDuracaoMediaStr).GetString());
        }

        [Fact]
        public async Task GestorDeFrota_RecebeADuracaoNulaEOTextoVazio()
        {
            DefinirCargo(CargoFuncionario.GESTOR_FROTA);

            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoCompleto, TokenDoCargo(CargoFuncionario.GESTOR_FROTA)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal(JsonValueKind.Null, corpo.GetProperty(NomeDuracaoMedia).ValueKind);
            Assert.Equal(string.Empty, corpo.GetProperty(NomeDuracaoMediaStr).GetString());
        }

        [Theory]
        [InlineData(PeriodoSoDe)]
        [InlineData(PeriodoSoAte)]
        public async Task PeriodoIncompleto_Devolve400ComAMensagemDeIncompleto(string periodo)
        {
            JsonElement corpo = await PedirComErroAsync(periodo);

            Assert.Equal(ConstantsMessage.ErroPeriodoFinanceiroIncompleto, corpo.GetProperty(NomeDetail).GetString());
        }

        [Fact]
        public async Task PeriodoInvertido_Devolve400ComAMensagemDeIntervalo()
        {
            JsonElement corpo = await PedirComErroAsync(PeriodoInvertido);

            Assert.Equal(ConstantsMessage.ErroPeriodoFinanceiroIntervalo, corpo.GetProperty(NomeDetail).GetString());
        }

        [Fact]
        public async Task PeriodoAcimaDe366Dias_Devolve400ComAMensagemDeLimite()
        {
            JsonElement corpo = await PedirComErroAsync(PeriodoAcimaDe366Dias);
            string mensagemEsperada = string.Format(ConstantsMessage.ErroPeriodoFinanceiroLimite, ConstantsValues.DiasLimitePeriodoFinanceiro);

            Assert.Equal(mensagemEsperada, corpo.GetProperty(NomeDetail).GetString());
        }

        private async Task<JsonElement> PedirComErroAsync(string periodo)
        {
            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + periodo, TokenDoCargo(CargoFuncionario.GESTOR_FROTA)));

            Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);

            return await LerJsonAsync(resposta);
        }

        [Fact]
        public async Task PeriodoCom366DiasDeDiferenca_Passa()
        {
            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoDe366Dias, TokenDoCargo(CargoFuncionario.GESTOR_FROTA)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task PeriodoNoPrimeiroDiaDoCalendario_Passa_ComRespostaDe200()
        {
            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoNoPisoDoCalendario, TokenDoCargo(CargoFuncionario.GESTOR_FROTA)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        }

        [Fact]
        public async Task SemDatas_UsaOPadraoDoDiaUmAteHoje()
        {
            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota, TokenDoCargo(CargoFuncionario.GESTOR_FROTA)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement corpo = await LerJsonAsync(resposta);
            Assert.Equal("01/11/2026", corpo.GetProperty(NomeDeStr).GetString());
            Assert.Equal("21/11/2026", corpo.GetProperty(NomeAteStr).GetString());
        }

        [Fact]
        public async Task Resposta_TemCabecalhoNoStore()
        {
            HttpResponseMessage resposta = await _cliente.SendAsync(Requisicao(Rota + PeriodoCompleto, TokenDoCargo(CargoFuncionario.GESTOR_FROTA)));

            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            Assert.True(resposta.Headers.CacheControl?.NoStore);
        }
    }

    /// <summary>
    /// Servidor de teste da tela 10: configuracao em memoria (chave JWT gerada a cada teste), repositorios de resultado, financeiro e
    /// de frota trocados por fakes (locadora 1: uma ordem encerrada de 100 e um recebido de locacao de 100 no periodo), sessao por
    /// FakeSessaoService e relogio fixo em 21/11/2026. Nao acessa o PostgreSQL.
    /// </summary>
    public class CustoResultadoFrotaWebFactory : WebApplicationFactory<Program>
    {
        public const string Emissor = "AutoVia.Api";
        public const string Audiencia = "AutoVia.Web";

        public CustoResultadoFrotaWebFactory()
        {
            ChaveJwt = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
            Log = new FakeLogService();
            Sessao = new FakeSessaoService();
        }

        public FakeLogService Log { get; }

        public string ChaveJwt { get; }

        public FakeSessaoService Sessao { get; }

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
                    { "ConnectionStrings:AutoViaConnection", "Host=localhost;Port=1;Database=teste_sem_banco;Username=teste;Password=teste" }
                };

                configuracao.AddInMemoryCollection(valores);
            });

            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IResultadoFrotaRepository>();
                services.AddSingleton<IResultadoFrotaRepository>(new FakeResultadoFrotaRepository(new List<OrdemFake>
                {
                    new OrdemFake(TipoManutencao.PREVENTIVA, 100m, new DateOnly(2026, 11, 2), new DateOnly(2026, 11, 5))
                }));
                services.RemoveAll<IPainelFinanceiroRepository>();
                services.AddSingleton<IPainelFinanceiroRepository>(CriarRepositorioFinanceiroFalso());
                services.RemoveAll<IPainelRepository>();
                services.AddSingleton<IPainelRepository>(CriarRepositorioPainelFalso());
                services.RemoveAll<IRelogio>();
                services.AddSingleton<IRelogio>(new FakeRelogio(new DateTime(2026, 11, 21, 10, 0, 0)));
                services.RemoveAll<ISessaoService>();
                services.AddSingleton<ISessaoService>(Sessao);
                services.RemoveAll<ILogService>();
                services.AddSingleton<ILogService>(Log);
            });
        }

        private static FakePainelFinanceiroRepository CriarRepositorioFinanceiroFalso()
        {
            Pagamento recebido = FabricaPagamentoFinanceiroDeTeste.Criar(1, TipoPagamento.DIARIA, StatusPagamento.PAGO, 100m, new DateOnly(2026, 11, 5), new DateOnly(2026, 11, 5));
            recebido.Locacao!.DataRetirada = new DateTime(2026, 11, 5, 9, 0, 0);
            recebido.Locacao!.DataDevolucaoPrevista = new DateTime(2026, 11, 9, 18, 0, 0);
            Dictionary<int, List<Pagamento>> dados = new Dictionary<int, List<Pagamento>>
            {
                [EmpresaDoTeste] = new List<Pagamento> { recebido }
            };

            return new FakePainelFinanceiroRepository(ContextoEmpresaDeTeste.Criar(EmpresaDoTeste, CargoFuncionario.ADMINISTRADOR), dados);
        }

        private static FakePainelRepository CriarRepositorioPainelFalso()
        {
            Dictionary<int, DadosPainelFake> dados = new Dictionary<int, DadosPainelFake>
            {
                [EmpresaDoTeste] = new DadosPainelFake
                {
                    Frota = new List<FrotaSituacaoContagem>
                    {
                        new FrotaSituacaoContagem { Situacao = StatusVeiculo.LOCADO, Quantidade = 1 }
                    }
                }
            };

            return new FakePainelRepository(ContextoEmpresaDeTeste.Criar(EmpresaDoTeste, CargoFuncionario.ADMINISTRADOR), dados);
        }

        private const int EmpresaDoTeste = 1;
    }
}
