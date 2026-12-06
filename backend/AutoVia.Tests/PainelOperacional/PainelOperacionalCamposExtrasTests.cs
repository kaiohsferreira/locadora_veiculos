using AutoMapper;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.PainelOperacional;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using Xunit;

namespace AutoVia.Tests.PainelOperacional
{
    /// <summary>
    /// Campos extras da tela 15 (lote 4 de 30/11/2026), com fakes: categoria e CPF mascarado por item, vistoria pendente
    /// (so em locacao), vistorias pendentes (so retiradas de hoje), devolucoes concluidas hoje e ocupacao da frota.
    /// </summary>
    public class PainelOperacionalCamposExtrasTests
    {
        private const int EmpresaDoTeste = 1;
        private const string CategoriaDeTeste = "SUV";
        private const string CpfDeTeste = "12345678901";
        private const string CpfMascaradoDeTeste = "123.***.***-01";
        private static readonly DateTime Agora = new DateTime(2026, 11, 16, 10, 0, 0);
        private static readonly DateTime Hoje = Agora.Date;

        private static PainelOperacionalService CriarServico(FakePainelOperacionalRepository repositorio, List<FrotaSituacaoContagem>? frota = null)
        {
            MapperConfiguration configuracao = new MapperConfiguration(opcoes => opcoes.AddProfile<PainelOperacionalProfile>(), NullLoggerFactory.Instance);
            IMapper mapper = configuracao.CreateMapper();
            DadosPainelFake dados = new DadosPainelFake { Frota = frota ?? new List<FrotaSituacaoContagem>() };
            FakePainelRepository painelFrota = new FakePainelRepository(ContextoEmpresaDeTeste.Criar(EmpresaDoTeste), new Dictionary<int, DadosPainelFake> { [EmpresaDoTeste] = dados });

            return new PainelOperacionalService(repositorio, painelFrota, new FakeRelogio(Agora), mapper, new FakeLogService(), ContextoEmpresaDeTeste.Criar());
        }

        private static Locacao CriarLocacao(int idLocacao, StatusLocacao status, DateTime retirada, DateTime devolucaoPrevista, string cpf = CpfDeTeste)
        {
            Categoria categoria = new Categoria { IdCategoria = 1, Nome = CategoriaDeTeste };
            Veiculo veiculo = new Veiculo { IdVeiculo = 202, Placa = "DEF5678", Marca = "Marca", Modelo = "Modelo", Categoria = categoria };
            Cliente cliente = new Cliente { IdCliente = 102, Nome = "Nome Cliente", Cpf = cpf };

            return new Locacao
            {
                IdLocacao = idLocacao,
                IdCliente = cliente.IdCliente,
                Cliente = cliente,
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                DataRetirada = retirada,
                DataDevolucaoPrevista = devolucaoPrevista,
                Status = status
            };
        }

        private static Reserva CriarReserva(int idReserva, DateTime retirada, DateTime devolucao)
        {
            Categoria categoria = new Categoria { IdCategoria = 1, Nome = CategoriaDeTeste };
            Veiculo veiculo = new Veiculo { IdVeiculo = 201, Placa = "ABC1234", Marca = "Marca", Modelo = "Modelo", Categoria = categoria };
            Cliente cliente = new Cliente { IdCliente = 101, Nome = "Nome Cliente", Cpf = CpfDeTeste };

            return new Reserva
            {
                IdReserva = idReserva,
                IdCliente = cliente.IdCliente,
                Cliente = cliente,
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                DataRetiradaPrevista = retirada,
                DataDevolucaoPrevista = devolucao,
                Status = StatusReserva.ATIVA
            };
        }

        [Fact]
        public async System.Threading.Tasks.Task GetPainelDiario_ReservaSemVistoriaPendente_DeixaNuloECategoriaECpfMascarado()
        {
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            repositorio.Reservas.Add(CriarReserva(31, Hoje.AddHours(8), Hoje.AddDays(1)));

            ReturnPainelDiarioVO retorno = await CriarServico(repositorio).GetPainelDiarioAsync();

            Assert.Null(retorno.Retiradas[0].VistoriaPendente);
            Assert.Equal(CategoriaDeTeste, retorno.Retiradas[0].CategoriaVeiculo);
            Assert.Equal(CpfMascaradoDeTeste, retorno.Retiradas[0].CpfMascarado);
            Assert.DoesNotContain(CpfDeTeste, retorno.Retiradas[0].CpfMascarado);
        }

        [Fact]
        public async System.Threading.Tasks.Task GetPainelDiario_LocacaoSemVistoriaEntrada_VistoriaPendenteVerdadeiro()
        {
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            repositorio.Locacoes.Add(CriarLocacao(41, StatusLocacao.EM_ANDAMENTO, Hoje.AddHours(9), Hoje.AddHours(18)));

            ReturnPainelDiarioVO retorno = await CriarServico(repositorio).GetPainelDiarioAsync();

            Assert.True(retorno.Retiradas[0].VistoriaPendente);
            Assert.Equal(CategoriaDeTeste, retorno.Retiradas[0].CategoriaVeiculo);
            Assert.Equal(CpfMascaradoDeTeste, retorno.Retiradas[0].CpfMascarado);
        }

        [Fact]
        public async System.Threading.Tasks.Task GetPainelDiario_LocacaoComVistoriaEntrada_VistoriaPendenteFalsoEVistoriasZero()
        {
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            repositorio.Locacoes.Add(CriarLocacao(41, StatusLocacao.EM_ANDAMENTO, Hoje.AddHours(9), Hoje.AddHours(18)));
            repositorio.IdsComVistoriaEntrada.Add(41);

            ReturnPainelDiarioVO retorno = await CriarServico(repositorio).GetPainelDiarioAsync();

            Assert.False(retorno.Retiradas[0].VistoriaPendente);
            Assert.Equal(0, retorno.VistoriasPendentes);
        }

        /// <summary>Locacao com devolucao prevista hoje mas retirada ontem nao conta em vistoriasPendentes (so retirada de hoje).</summary>
        [Fact]
        public async System.Threading.Tasks.Task GetPainelDiario_VistoriasPendentes_SoLocacoesComRetiradaNoDia()
        {
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            repositorio.Locacoes.Add(CriarLocacao(41, StatusLocacao.EM_ANDAMENTO, Hoje.AddHours(9), Hoje.AddDays(2)));
            repositorio.Locacoes.Add(CriarLocacao(42, StatusLocacao.EM_ANDAMENTO, Hoje.AddDays(-1).AddHours(8), Hoje.AddHours(18)));

            ReturnPainelDiarioVO retorno = await CriarServico(repositorio).GetPainelDiarioAsync();

            Assert.Equal(1, retorno.VistoriasPendentes);
            Assert.Single(retorno.Devolucoes);
            Assert.True(retorno.Devolucoes[0].VistoriaPendente);
        }

        [Fact]
        public async System.Threading.Tasks.Task GetPainelDiario_MesmaLocacaoNasDuasListas_MesmaVistoriaPendente()
        {
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            repositorio.Locacoes.Add(CriarLocacao(41, StatusLocacao.EM_ANDAMENTO, Hoje.AddHours(9), Hoje.AddHours(18)));

            ReturnPainelDiarioVO retorno = await CriarServico(repositorio).GetPainelDiarioAsync();

            Assert.Equal(retorno.Retiradas[0].VistoriaPendente, retorno.Devolucoes[0].VistoriaPendente);
        }

        [Fact]
        public async System.Threading.Tasks.Task GetPainelDiario_CpfInvalido_CpfMascaradoNulo()
        {
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            repositorio.Locacoes.Add(CriarLocacao(41, StatusLocacao.EM_ANDAMENTO, Hoje.AddHours(9), Hoje.AddHours(18), "123"));

            ReturnPainelDiarioVO retorno = await CriarServico(repositorio).GetPainelDiarioAsync();

            Assert.Null(retorno.Retiradas[0].CpfMascarado);
        }

        /// <summary>Ocupacao: locados 2 sobre 5 em operacao (VENDIDO fora) = 40,0%; devolucao de hoje conta, a de ontem nao.</summary>
        [Fact]
        public async System.Threading.Tasks.Task GetPainelDiario_OcupacaoEConcluidasHoje_ComORelogioDeTeste()
        {
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            Locacao devolvidaHoje = CriarLocacao(41, StatusLocacao.FINALIZADA, Hoje.AddDays(-3), Hoje.AddDays(-1));
            devolvidaHoje.DataDevolucaoEfetiva = Hoje.AddHours(10);
            Locacao devolvidaOntem = CriarLocacao(42, StatusLocacao.FINALIZADA, Hoje.AddDays(-4), Hoje.AddDays(-2));
            devolvidaOntem.DataDevolucaoEfetiva = Hoje.AddDays(-1).AddHours(18);
            repositorio.Locacoes.Add(devolvidaHoje);
            repositorio.Locacoes.Add(devolvidaOntem);
            List<FrotaSituacaoContagem> frota = new List<FrotaSituacaoContagem>
            {
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.LOCADO, Quantidade = 2 },
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.DISPONIVEL, Quantidade = 3 },
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.VENDIDO, Quantidade = 5 }
            };

            ReturnPainelDiarioVO retorno = await CriarServico(repositorio, frota).GetPainelDiarioAsync();

            Assert.Equal(1, retorno.DevolucoesConcluidasHoje);
            Assert.Equal(2, retorno.VeiculosLocados);
            Assert.Equal(5, retorno.TotalVeiculos);
            Assert.Equal(40.0m, retorno.TaxaOcupacaoPercentual);
        }

        [Fact]
        public async System.Threading.Tasks.Task GetPainelDiario_SemVeiculoEmOperacao_TaxaZero()
        {
            List<FrotaSituacaoContagem> frota = new List<FrotaSituacaoContagem>
            {
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.VENDIDO, Quantidade = 4 }
            };

            ReturnPainelDiarioVO retorno = await CriarServico(new FakePainelOperacionalRepository(), frota).GetPainelDiarioAsync();

            Assert.Equal(0m, retorno.TaxaOcupacaoPercentual);
            Assert.Equal(0, retorno.TotalVeiculos);
        }

        /// <summary>Regra compartilhada: VENDIDO e BAIXADO ficam fora da operacao; todos os outros entram.</summary>
        [Fact]
        public void RegrasOcupacaoFrota_EmOperacao_SoVendidoEBaixadoFicamFora()
        {
            foreach (StatusVeiculo situacao in Enum.GetValues<StatusVeiculo>())
            {
                bool esperado = situacao != StatusVeiculo.VENDIDO && situacao != StatusVeiculo.BAIXADO;

                Assert.Equal(esperado, RegrasOcupacaoFrota.EmOperacao(situacao));
            }
        }

        [Fact]
        public void RegrasOcupacaoFrota_CalcularTaxa_SemDenominadorDevolveZero()
        {
            Assert.Equal(0m, RegrasOcupacaoFrota.CalcularTaxaOcupacao(0, 0));
            Assert.Equal(0m, RegrasOcupacaoFrota.CalcularTaxaOcupacao(3, -1));
        }

        /// <summary>Uma casa decimal, arredondamento AwayFromZero: 1/3 vira 33,3; 1/16 vira 6,3 (6,25 arredonda para cima).</summary>
        [Theory]
        [InlineData(1, 3, 33.3)]
        [InlineData(2, 3, 66.7)]
        [InlineData(1, 8, 12.5)]
        [InlineData(1, 16, 6.3)]
        public void RegrasOcupacaoFrota_CalcularTaxa_ArredondaUmaCasaAwayFromZero(int locados, int total, decimal esperado)
        {
            Assert.Equal(esperado, RegrasOcupacaoFrota.CalcularTaxaOcupacao(locados, total));
        }
    }
}
