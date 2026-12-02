using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Reservas;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Tests.ClienteLocadora;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>Exercita a API e os serviços reais via HTTP, com persistência compartilhada em memória.</summary>
    public sealed class ReservaCriacaoHttpTests
    {
        private const string RotaReservas = "/api/reservas";
        private const string RotaVeiculos = "/api/veiculos";
        private const string RotaPainelHoje = "/api/painel-operacional/hoje";
        private const string CampoIdReserva = "idReserva";
        private const string CampoIdVeiculo = "idVeiculo";
        private const string CampoCodigo = "codigo";
        private const string CampoCodigoReserva = "codigoReserva";
        private const string CampoData = "data";
        private const string CampoDataHora = "dataHora";
        private const string CampoOrigem = "origem";
        private const string CampoRetiradas = "retiradas";
        private const string CampoDevolucoes = "devolucoes";
        private const string CampoStatus = "status";
        private const string CampoDetalhe = "detail";
        private const string CampoDiarias = "diarias";
        private const string CampoValorEstimado = "valorEstimado";
        private const string TipoProblema = "application/problem+json";
        private const string FormatoCodigo = "^" + ConstantsValues.PrefixoCodigoReserva + "[0-9]{5,}$";
        private const string NomeLocadora = "Locadora RF-13";
        private const int IdEmpresa = 21;
        private const int IdOutraEmpresa = 22;
        private const int IdVeiculo = 39;
        private const int Diarias = 3;
        private const decimal ValorDiaria = 150m;
        private static readonly DateTime Agora = new DateTime(2026, 11, 20, 12, 0, 0);
        private static readonly DateOnly Retirada = DateOnly.FromDateTime(Agora).AddDays(1);
        private static readonly DateOnly Devolucao = Retirada.AddDays(Diarias);

        [Fact]
        public async Task Post_AprovadoCriaReservaEFuncionarioLeVeiculoReservado()
        {
            using FabricaReserva fabrica = new FabricaReserva(StatusCadastroCliente.APROVADO);
            using HttpClient cliente = fabrica.CriarClienteTitular();
            using HttpClient funcionario = fabrica.CriarClienteFuncionario();

            await ConferirStatusDaFrotaAsync(funcionario, StatusVeiculo.DISPONIVEL);

            using HttpResponseMessage resposta = await CriarReservaAsync(cliente, Retirada, Devolucao);
            Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
            JsonElement criada = await resposta.Content.ReadFromJsonAsync<JsonElement>();
            int idReserva = criada.GetProperty(CampoIdReserva).GetInt32();
            Assert.True(idReserva > 0);
            Assert.Equal(IdVeiculo, criada.GetProperty(CampoIdVeiculo).GetInt32());
            Assert.Equal(nameof(StatusReserva.ATIVA), criada.GetProperty(CampoStatus).GetString());
            Assert.Equal(Diarias, criada.GetProperty(CampoDiarias).GetInt32());
            Assert.Equal(Diarias * ValorDiaria, criada.GetProperty(CampoValorEstimado).GetDecimal());
            Assert.Equal(1, fabrica.Reservas.ChamadasDeInsercao);

            string? codigo = criada.GetProperty(CampoCodigo).GetString();
            Assert.NotNull(codigo);
            Assert.Matches(FormatoCodigo, codigo);

            Uri? location = resposta.Headers.Location;
            Assert.NotNull(location);
            string caminho = location.IsAbsoluteUri ? location.PathAndQuery : location.OriginalString;
            Assert.Equal($"{RotaReservas}/{idReserva}", caminho);

            await ConferirStatusDaFrotaAsync(funcionario, StatusVeiculo.RESERVADO);

            using HttpResponseMessage consulta = await cliente.GetAsync(caminho);
            Assert.Equal(HttpStatusCode.OK, consulta.StatusCode);
            JsonElement reserva = await consulta.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(idReserva, reserva.GetProperty(CampoIdReserva).GetInt32());
            Assert.Equal(IdVeiculo, reserva.GetProperty(CampoIdVeiculo).GetInt32());
            Assert.Equal(codigo, reserva.GetProperty(CampoCodigo).GetString());
        }

        [Fact]
        public async Task Post_RetiradaHojeApareceNasRetiradasDoPainelDaLocadora()
        {
            using FabricaReserva fabrica = new FabricaReserva(StatusCadastroCliente.APROVADO);
            using HttpClient cliente = fabrica.CriarClienteTitular();
            using HttpClient funcionario = fabrica.CriarClienteFuncionario();
            using HttpClient funcionarioOutraLocadora = fabrica.CriarClienteFuncionarioDeOutraLocadora();
            DateOnly hoje = DateOnly.FromDateTime(Agora);

            using HttpResponseMessage cadastro = await CriarReservaAsync(cliente, hoje, hoje.AddDays(1));
            Assert.Equal(HttpStatusCode.Created, cadastro.StatusCode);
            JsonElement criada = await cadastro.Content.ReadFromJsonAsync<JsonElement>();
            int idReserva = criada.GetProperty(CampoIdReserva).GetInt32();
            string? codigo = criada.GetProperty(CampoCodigo).GetString();
            Assert.True(idReserva > 0);
            Assert.NotNull(codigo);
            Assert.Matches(FormatoCodigo, codigo);

            using HttpResponseMessage consulta = await funcionario.GetAsync(RotaPainelHoje);
            Assert.Equal(HttpStatusCode.OK, consulta.StatusCode);
            JsonElement painel = await consulta.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(hoje, painel.GetProperty(CampoData).Deserialize<DateOnly>());
            JsonElement retirada = Assert.Single(painel.GetProperty(CampoRetiradas).EnumerateArray());
            Assert.Equal(idReserva, retirada.GetProperty(CampoIdReserva).GetInt32());
            Assert.Equal(codigo, retirada.GetProperty(CampoCodigoReserva).GetString());
            Assert.Equal(nameof(Reserva).ToUpperInvariant(), retirada.GetProperty(CampoOrigem).GetString());
            Assert.Equal(StaticMethods.FormateDateTimeToPTBR(Agora.Date), retirada.GetProperty(CampoDataHora).GetString());
            Assert.Empty(painel.GetProperty(CampoDevolucoes).EnumerateArray());

            // O recorte por locadora e feito por este teste (o fake do painel nao filtra): a outra locadora ve a lista vazia.
            using HttpResponseMessage consultaOutraLocadora = await funcionarioOutraLocadora.GetAsync(RotaPainelHoje);
            Assert.Equal(HttpStatusCode.OK, consultaOutraLocadora.StatusCode);
            JsonElement outroPainel = await consultaOutraLocadora.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Empty(outroPainel.GetProperty(CampoRetiradas).EnumerateArray());
            Assert.Empty(outroPainel.GetProperty(CampoDevolucoes).EnumerateArray());
        }

        [Fact]
        public async Task Get_DevolucaoDeHojeApareceNasDevolucoesDoPainelDaLocadora()
        {
            using FabricaReserva fabrica = new FabricaReserva(StatusCadastroCliente.APROVADO);
            using HttpClient funcionario = fabrica.CriarClienteFuncionario();
            using HttpClient funcionarioOutraLocadora = fabrica.CriarClienteFuncionarioDeOutraLocadora();
            const int idLocacaoDeHoje = 501;
            Veiculo veiculo = new Veiculo { IdVeiculo = 40, IdEmpresa = IdEmpresa, Status = StatusVeiculo.LOCADO, ValorDiaria = ValorDiaria };
            fabrica.LocacoesDoPainel.Add(new Locacao
            {
                IdLocacao = idLocacaoDeHoje,
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                Status = StatusLocacao.EM_ANDAMENTO,
                DataRetirada = Agora.AddDays(-2),
                DataDevolucaoPrevista = Agora.Date.AddHours(18),
                ValorDiaria = ValorDiaria
            });

            using HttpResponseMessage consulta = await funcionario.GetAsync(RotaPainelHoje);
            Assert.Equal(HttpStatusCode.OK, consulta.StatusCode);
            JsonElement painel = await consulta.Content.ReadFromJsonAsync<JsonElement>();
            JsonElement devolucao = Assert.Single(painel.GetProperty(CampoDevolucoes).EnumerateArray());
            Assert.Equal(idLocacaoDeHoje, devolucao.GetProperty("idLocacao").GetInt32());
            Assert.Empty(painel.GetProperty(CampoRetiradas).EnumerateArray());

            using HttpResponseMessage consultaOutra = await funcionarioOutraLocadora.GetAsync(RotaPainelHoje);
            Assert.Equal(HttpStatusCode.OK, consultaOutra.StatusCode);
            JsonElement outroPainel = await consultaOutra.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Empty(outroPainel.GetProperty(CampoDevolucoes).EnumerateArray());
        }

        [Fact]
        public async Task Post_PeriodoInvertidoRetorna400SemInsercaoOuMudancaNaFrota()
        {
            using FabricaReserva fabrica = new FabricaReserva(StatusCadastroCliente.APROVADO);
            using HttpClient cliente = fabrica.CriarClienteTitular();
            using HttpClient funcionario = fabrica.CriarClienteFuncionario();

            await ConferirStatusDaFrotaAsync(funcionario, StatusVeiculo.DISPONIVEL);

            using HttpResponseMessage resposta = await CriarReservaAsync(cliente, Devolucao, Retirada);

            await ConferirProblemaAsync(resposta, HttpStatusCode.BadRequest, ConstantsMessage.ErroReservaPeriodoInvalido);
            Assert.Equal(0, fabrica.Reservas.ChamadasDeInsercao);
            Assert.Null(fabrica.Reservas.Armazenada);
            await ConferirStatusDaFrotaAsync(funcionario, StatusVeiculo.DISPONIVEL);
        }

        [Theory]
        [InlineData(StatusCadastroCliente.PENDENTE, ConstantsMessage.ErroReservaCadastroEmAnalise)]
        [InlineData(StatusCadastroCliente.RECUSADO, ConstantsMessage.ErroReservaCadastroRecusado)]
        public async Task Post_CadastroSemAprovacaoRetorna409SemInsercaoOuMudancaNaFrota(
            StatusCadastroCliente status, string mensagem)
        {
            using FabricaReserva fabrica = new FabricaReserva(status);
            using HttpClient cliente = fabrica.CriarClienteTitular();
            using HttpClient funcionario = fabrica.CriarClienteFuncionario();

            using HttpResponseMessage resposta = await CriarReservaAsync(cliente, Retirada, Devolucao);

            await ConferirProblemaAsync(resposta, HttpStatusCode.Conflict, string.Format(CultureInfo.InvariantCulture, mensagem, NomeLocadora));
            Assert.Equal(0, fabrica.Reservas.ChamadasDeInsercao);
            Assert.Null(fabrica.Reservas.Armazenada);
            await ConferirStatusDaFrotaAsync(funcionario, StatusVeiculo.DISPONIVEL);
        }

        private static Task<HttpResponseMessage> CriarReservaAsync(HttpClient cliente, DateOnly retirada, DateOnly devolucao)
        {
            CriarReservaVO entrada = new CriarReservaVO
            {
                IdVeiculo = IdVeiculo,
                DataRetirada = retirada,
                DataDevolucao = devolucao
            };

            return cliente.PostAsJsonAsync(RotaReservas, entrada);
        }

        private static async Task ConferirStatusDaFrotaAsync(HttpClient funcionario, StatusVeiculo esperado)
        {
            using HttpResponseMessage resposta = await funcionario.GetAsync($"{RotaVeiculos}/{IdVeiculo}");
            Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
            JsonElement veiculo = await resposta.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(IdVeiculo, veiculo.GetProperty(CampoIdVeiculo).GetInt32());
            Assert.Equal(esperado.ToString(), veiculo.GetProperty(CampoStatus).GetString());
        }

        private static async Task ConferirProblemaAsync(HttpResponseMessage resposta, HttpStatusCode status, string detalhe)
        {
            Assert.Equal(status, resposta.StatusCode);
            Assert.Equal(TipoProblema, resposta.Content.Headers.ContentType?.MediaType);
            JsonElement problema = await resposta.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal((int)status, problema.GetProperty(CampoStatus).GetInt32());
            Assert.Equal(detalhe, problema.GetProperty(CampoDetalhe).GetString());
        }

        private sealed class FabricaReserva : AutenticacaoWebFactory
        {
            private readonly FakeLogService _log = new FakeLogService();
            private readonly ArmazenamentoClienteLocadora _locadoras = new ArmazenamentoClienteLocadora();
            private readonly FakeVeiculoRepository _veiculos = new FakeVeiculoRepository();

            public FabricaReserva(StatusCadastroCliente statusDoCadastro)
            {
                Cliente titular = Repositorio.Clientes[0];
                Funcionario funcionario = Repositorio.Funcionarios[0];
                Empresa locadora = new Empresa { IdEmpresa = IdEmpresa, NomeFantasia = NomeLocadora, Ativo = true };

                funcionario.IdEmpresa = locadora.IdEmpresa;
                Repositorio.AdicionarEmpresa(locadora);
                _locadoras.AdicionarEmpresa(locadora);
                _locadoras.Semear(titular.IdCliente, locadora.IdEmpresa, statusDoCadastro);

                _veiculos.Adicionar(new Veiculo
                {
                    IdVeiculo = IdVeiculo,
                    IdEmpresa = locadora.IdEmpresa,
                    Empresa = locadora,
                    Status = StatusVeiculo.DISPONIVEL,
                    ValorDiaria = ValorDiaria
                });

                Veiculo veiculoCompartilhado = Assert.Single(_veiculos.Veiculos);
                Reservas = new RepositorioReservaEmMemoria(veiculoCompartilhado, _log);
            }

            public RepositorioReservaEmMemoria Reservas { get; }

            /// <summary>Locacoes que o repositorio falso do painel operacional devolve (o recorte por locadora e feito no teste).</summary>
            public List<Locacao> LocacoesDoPainel { get; } = new List<Locacao>();

            public HttpClient CriarClienteTitular()
            {
                Cliente titular = Repositorio.Clientes[0];
                return CriarClienteAutenticado(PerfilUsuario.CLIENTE, titular.IdCliente, titular.Nome, HashSenhaCliente, null, null);
            }

            public HttpClient CriarClienteFuncionario()
            {
                Funcionario funcionario = Repositorio.Funcionarios[0];
                return CriarClienteAutenticado(
                    PerfilUsuario.FUNCIONARIO,
                    funcionario.IdFuncionario,
                    funcionario.Nome,
                    HashSenhaFuncionario,
                    funcionario.Cargo,
                    funcionario.IdEmpresa);
            }

            public HttpClient CriarClienteFuncionarioDeOutraLocadora()
            {
                Empresa locadora = new Empresa { IdEmpresa = IdOutraEmpresa, NomeFantasia = NomeLocadora, Ativo = true };
                Repositorio.AdicionarEmpresa(locadora);
                Funcionario funcionario = new Funcionario
                {
                    IdEmpresa = locadora.IdEmpresa,
                    Nome = nameof(Funcionario),
                    Cargo = CargoFuncionario.ATENDENTE,
                    Ativo = true,
                    SenhaHash = HashSenhaFuncionario
                };
                Repositorio.AdicionarFuncionario(funcionario);
                return CriarClienteAutenticado(
                    PerfilUsuario.FUNCIONARIO,
                    funcionario.IdFuncionario,
                    funcionario.Nome,
                    HashSenhaFuncionario,
                    funcionario.Cargo,
                    funcionario.IdEmpresa);
            }

            protected override void ConfigureWebHost(IWebHostBuilder builder)
            {
                base.ConfigureWebHost(builder);
                builder.ConfigureTestServices(servicos =>
                {
                    servicos.Replace(ServiceDescriptor.Singleton<ILogService>(_log));
                    servicos.Replace(ServiceDescriptor.Singleton<IReservaRepository>(Reservas));
                    servicos.Replace(ServiceDescriptor.Scoped<IPainelOperacionalRepository>(CriarRepositorioPainel));
                    servicos.RemoveAll<IPainelRepository>();
                    servicos.AddScoped<IPainelRepository>(provedor => new FakePainelRepository(
                        provedor.GetRequiredService<IContextoEmpresa>(), new Dictionary<int, DadosPainelFake>()));
                    servicos.Replace(ServiceDescriptor.Singleton<IVeiculoRepository>(_veiculos));
                    servicos.Replace(ServiceDescriptor.Scoped<IClienteLocadoraRepository>(provedor =>
                        new FakeClienteLocadoraRepository(provedor.GetRequiredService<IContextoEmpresa>(), _locadoras)));
                    servicos.Replace(ServiceDescriptor.Singleton<IRelogio>(new FakeRelogio(Agora)));
                    servicos.Replace(ServiceDescriptor.Singleton<INotificacaoTransacionalService, FakeNotificacaoTransacionalService>());
                });
            }

            private IPainelOperacionalRepository CriarRepositorioPainel(IServiceProvider provedor)
            {
                IContextoEmpresa contexto = provedor.GetRequiredService<IContextoEmpresa>();
                FakePainelOperacionalRepository painel = new FakePainelOperacionalRepository();
                // O fake exerce o contexto autenticado e simula o recorte de empresa da consulta EF.
                if (Reservas.Armazenada is Reserva reserva && reserva.Veiculo.IdEmpresa == contexto.IdEmpresa)
                {
                    painel.Reservas.Add(reserva);
                }

                foreach (Locacao locacao in LocacoesDoPainel)
                {
                    if (locacao.Veiculo.IdEmpresa == contexto.IdEmpresa)
                    {
                        painel.Locacoes.Add(locacao);
                    }
                }

                return painel;
            }

            private HttpClient CriarClienteAutenticado(
                PerfilUsuario perfil, int id, string nome, string hashSenha, CargoFuncionario? cargo, int? idEmpresa)
            {
                HttpClient cliente = CreateClient();
                using IServiceScope escopo = Services.CreateScope();
                ITokenService tokens = escopo.ServiceProvider.GetRequiredService<ITokenService>();
                string versaoSessao = tokens.CalcularVersaoSessao(hashSenha);
                string token = tokens.GerarToken(perfil, id, nome, cargo, versaoSessao, false, idEmpresa).Token;
                cliente.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(ConstantsValues.TipoTokenBearer, token);
                return cliente;
            }
        }

        /// <summary>Simula as duas gravações do repositório para a prova HTTP sequencial.</summary>
        private sealed class RepositorioReservaEmMemoria : FakeReservaRepository, IReservaRepository
        {
            private readonly Veiculo _veiculo;
            private readonly ILogService _log;

            public RepositorioReservaEmMemoria(Veiculo veiculo, ILogService log)
            {
                _veiculo = veiculo;
                _log = log;
                VincularVeiculo(veiculo);
            }

            async Task<Reserva> IReservaRepository.InsertAtomicallyAsync(Reserva reserva)
            {
                try
                {
                    if (reserva.IdVeiculo != _veiculo.IdVeiculo)
                    {
                        throw new NotFoundException(ConstantsMessage.ErroReservaVeiculoNaoEncontrado);
                    }

                    reserva.Veiculo = _veiculo;
                    Reserva criada = await base.InsertAtomicallyAsync(reserva);
                    _veiculo.Status = StatusVeiculo.RESERVADO;
                    return criada;
                }
                catch (Exception ex)
                {
                    _log.Write(ex, ConstantsMessage.ErroCriarReserva, GetType().ToString());
                    throw;
                }
            }
        }
    }
}
