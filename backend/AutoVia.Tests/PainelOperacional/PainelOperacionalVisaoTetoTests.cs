using AutoMapper;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.PainelOperacional;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.PainelOperacional
{
    /// <summary>
    /// Painel do dia na visao da plataforma (B2): o teto de 200 itens por lista vale so na consulta da equipe (listasCortadas
    /// true), os totais contam antes do corte (retiradas: RESERVA e LOCACAO; devolucoes: so LOCACAO) e fora da visao nao ha
    /// corte nem os campos novos no JSON.
    /// </summary>
    public class PainelOperacionalVisaoTetoTests
    {
        /// <summary>
        /// Teto de itens por lista do painel do dia na consulta da equipe, como o contrato painel-operacional o fixa (campo
        /// listasCortadas) e como a tela o anuncia ("Mostrando os primeiros 200 itens"). E o valor que os testes conferem; a
        /// constante de producao (ConstantsValues.TetoItensPainelDiarioConsulta) tem de ser igual a ele, o que o teste
        /// TetoDeProducaoIgualAoDoContrato confere. Mudar o teto exige mudar contrato e tela juntos.
        /// </summary>
        private const int TetoDoContratoPainelDiario = 200;

        private const int IdEmpresaDoTeste = 1;
        private const int IdLocadoraDoVeiculo = 1;
        private const string NomeLocadoraDoVeiculo = "Locadora Teste";
        private const int TotalAcimaDoTeto = 205;
        private const int TotalDeReservas = 100;
        private const string NomeDoCampoListasCortadas = "ListasCortadas";
        private const string NomeDoCampoRetiradasTotal = "RetiradasTotal";
        private const string NomeDoCampoDevolucoesTotal = "DevolucoesTotal";
        private const string NomeDoCampoIdLocadora = "IdLocadora";
        private static readonly DateTime AgoraFixa = new DateTime(2026, 12, 4, 10, 0, 0);

        [Fact]
        public async Task Visao_RetiradasAcimaDoTeto_CortaEmDuzentosECadaTotalContaTudo()
        {
            DateTime hoje = AgoraFixa.Date;
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            for (int i = 1; i <= TotalAcimaDoTeto; i++)
            {
                repositorio.Reservas.Add(CriarReserva(i, hoje.AddHours(8), hoje.AddDays(1)));
            }
            PainelOperacionalService servico = CriarServico(repositorio, ContextoDaVisao());

            ReturnPainelDiarioVO retorno = await servico.GetPainelDiarioAsync();

            Assert.True(retorno.ListasCortadas);
            Assert.Equal(TetoDoContratoPainelDiario, retorno.Retiradas.Count);
            Assert.Equal(TotalAcimaDoTeto, retorno.RetiradasTotal);
        }

        /// <summary>Confere que a constante de producao do teto e a mesma do contrato painel-operacional (listasCortadas) e da tela.</summary>
        [Fact]
        public void TetoDeProducaoIgualAoDoContrato()
        {
            Assert.Equal(TetoDoContratoPainelDiario, ConstantsValues.TetoItensPainelDiarioConsulta);
        }

        [Fact]
        public async Task Visao_DevolucoesTotalContaSoLocacoesAntesDoCorte()
        {
            DateTime hoje = AgoraFixa.Date;
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            for (int i = 1; i <= TotalDeReservas; i++)
            {
                repositorio.Reservas.Add(CriarReserva(i, hoje.AddDays(-2), hoje.AddHours(9)));
            }
            int totalDeLocacoes = TotalAcimaDoTeto - TotalDeReservas;
            for (int i = 1; i <= totalDeLocacoes; i++)
            {
                repositorio.Locacoes.Add(CriarLocacao(i, hoje.AddHours(7), hoje.AddHours(10)));
            }
            PainelOperacionalService servico = CriarServico(repositorio, ContextoDaVisao());

            ReturnPainelDiarioVO retorno = await servico.GetPainelDiarioAsync();

            Assert.True(retorno.ListasCortadas);
            Assert.Equal(TetoDoContratoPainelDiario, retorno.Devolucoes.Count);
            Assert.Equal(totalDeLocacoes, retorno.DevolucoesTotal);
            Assert.Equal(totalDeLocacoes, retorno.RetiradasTotal);
        }

        [Fact]
        public async Task Visao_AbaixoDoTeto_NaoCortaENaoMarcaListasCortadas()
        {
            DateTime hoje = AgoraFixa.Date;
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            repositorio.Reservas.Add(CriarReserva(1, hoje.AddHours(8), hoje.AddDays(1)));
            repositorio.Locacoes.Add(CriarLocacao(2, hoje.AddHours(9), hoje.AddHours(18)));
            PainelOperacionalService servico = CriarServico(repositorio, ContextoDaVisao());

            ReturnPainelDiarioVO retorno = await servico.GetPainelDiarioAsync();

            Assert.False(retorno.ListasCortadas);
            Assert.Equal(2, retorno.Retiradas.Count);
            Assert.Equal(2, retorno.RetiradasTotal);
            Assert.Equal(1, retorno.DevolucoesTotal);
        }

        [Fact]
        public async Task ForaDaVisao_NaoCortaENaoPreencheOsCamposNovos()
        {
            DateTime hoje = AgoraFixa.Date;
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            for (int i = 1; i <= TotalAcimaDoTeto; i++)
            {
                repositorio.Reservas.Add(CriarReserva(i, hoje.AddHours(8), hoje.AddDays(1)));
            }
            PainelOperacionalService servico = CriarServico(repositorio, ContextoDeLocadora());

            ReturnPainelDiarioVO retorno = await servico.GetPainelDiarioAsync();
            string json = JsonSerializer.Serialize(retorno);

            Assert.Equal(TotalAcimaDoTeto, retorno.Retiradas.Count);
            Assert.Null(retorno.ListasCortadas);
            Assert.Null(retorno.RetiradasTotal);
            Assert.Null(retorno.DevolucoesTotal);
            Assert.DoesNotContain(NomeDoCampoListasCortadas, json);
            Assert.DoesNotContain(NomeDoCampoRetiradasTotal, json);
            Assert.DoesNotContain(NomeDoCampoDevolucoesTotal, json);
            Assert.DoesNotContain(NomeDoCampoIdLocadora, json);
        }

        [Fact]
        public async Task Visao_ItensTrazemALocadoraDoVeiculo()
        {
            DateTime hoje = AgoraFixa.Date;
            FakePainelOperacionalRepository repositorio = new FakePainelOperacionalRepository();
            repositorio.Reservas.Add(CriarReserva(1, hoje.AddHours(8), hoje.AddDays(1)));
            PainelOperacionalService servico = CriarServico(repositorio, ContextoDaVisao());

            ReturnPainelDiarioVO retorno = await servico.GetPainelDiarioAsync();

            Assert.Equal(IdLocadoraDoVeiculo, retorno.Retiradas[0].IdLocadora);
            Assert.Equal(NomeLocadoraDoVeiculo, retorno.Retiradas[0].NomeLocadora);
        }

        /// <summary>Contexto da equipe com a visao ligada e sem locadora escolhida (todas as locadoras).</summary>
        private static IContextoEmpresa ContextoDaVisao()
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdEmpresaDoTeste, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            contexto.DefinirVisaoPlataforma(null);

            return contexto;
        }

        /// <summary>Contexto de uma locadora comum: sem visao, o painel sai como hoje.</summary>
        private static IContextoEmpresa ContextoDeLocadora()
        {
            return ContextoEmpresaDeTeste.Criar(IdEmpresaDoTeste, CargoFuncionario.ADMINISTRADOR, false, TipoFuncionario.LOCADORA);
        }

        private static PainelOperacionalService CriarServico(FakePainelOperacionalRepository repositorio, IContextoEmpresa contexto)
        {
            MapperConfiguration configuracao = new MapperConfiguration(opcoes => opcoes.AddProfile<PainelOperacionalProfile>(), NullLoggerFactory.Instance);
            IMapper mapper = configuracao.CreateMapper();
            DadosPainelFake dados = new DadosPainelFake { Frota = new List<FrotaSituacaoContagem>() };
            FakePainelRepository painelFrota = new FakePainelRepository(contexto, new Dictionary<int, DadosPainelFake> { [IdEmpresaDoTeste] = dados });

            return new PainelOperacionalService(repositorio, painelFrota, new FakeRelogio(AgoraFixa), mapper, new FakeLogService(), contexto);
        }

        private static Empresa CriarLocadoraDoVeiculo()
        {
            return new Empresa { IdEmpresa = IdLocadoraDoVeiculo, NomeFantasia = NomeLocadoraDoVeiculo };
        }

        private static Veiculo CriarVeiculo()
        {
            return new Veiculo
            {
                IdVeiculo = 201,
                IdEmpresa = IdLocadoraDoVeiculo,
                Empresa = CriarLocadoraDoVeiculo(),
                Placa = "ABC1234",
                Marca = "Marca",
                Modelo = "Modelo"
            };
        }

        private static Reserva CriarReserva(int idReserva, DateTime dataRetirada, DateTime dataDevolucao)
        {
            Cliente cliente = new Cliente { IdCliente = 101, Nome = "Nome Cliente" };
            Veiculo veiculo = CriarVeiculo();

            return new Reserva
            {
                IdReserva = idReserva,
                IdCliente = cliente.IdCliente,
                Cliente = cliente,
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                DataRetiradaPrevista = dataRetirada,
                DataDevolucaoPrevista = dataDevolucao,
                Status = StatusReserva.CONFIRMADA
            };
        }

        private static Locacao CriarLocacao(int idLocacao, DateTime dataRetirada, DateTime dataDevolucao)
        {
            Cliente cliente = new Cliente { IdCliente = 102, Nome = "Nome Cliente" };
            Veiculo veiculo = CriarVeiculo();

            return new Locacao
            {
                IdLocacao = idLocacao,
                IdCliente = cliente.IdCliente,
                Cliente = cliente,
                IdVeiculo = veiculo.IdVeiculo,
                Veiculo = veiculo,
                DataRetirada = dataRetirada,
                DataDevolucaoPrevista = dataDevolucao,
                Status = StatusLocacao.EM_ANDAMENTO
            };
        }
    }
}
