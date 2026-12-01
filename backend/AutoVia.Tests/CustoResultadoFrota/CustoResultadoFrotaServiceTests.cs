using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.CustoResultadoFrota;
using AutoVia.Communication.ViewObjects.PainelFinanceiro;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.CustoResultadoFrota
{
    /// <summary>
    /// Servico da tela 10 (lote 4 de 30/11/2026) com repositorios falsos: valores so para quem ve valores (o repositorio financeiro
    /// nao e chamado sem permissao), custo por tipo com custo nulo, periodo anterior e variacao, composicao que fecha, frota, ordens
    /// abertas, tempo medio, periodo padrao e falha com log e relancamento. Sem banco.
    /// </summary>
    public class CustoResultadoFrotaServiceTests
    {
        private const int EmpresaDoTeste = 1;
        private const string DataPadraoDeInicio = "01/11/2026";
        private const string DataPadraoDeHoje = "21/11/2026";
        private static readonly DateTime AgoraDoTeste = new DateTime(2026, 11, 21, 10, 0, 0);

        private static FiltroPainelFinanceiroVO PeriodoDeNovembro()
        {
            return new FiltroPainelFinanceiroVO
            {
                De = new DateOnly(2026, 11, 1),
                Ate = new DateOnly(2026, 11, 21)
            };
        }

        /// <summary>Ordens da locadora: duas encerradas com custo, uma com custo nulo, uma desativada, uma fora do periodo e uma aberta.</summary>
        private static List<OrdemFake> OrdensDoPeriodo()
        {
            return new List<OrdemFake>
            {
                new OrdemFake(TipoManutencao.PREVENTIVA, 100m, new DateOnly(2026, 11, 2), new DateOnly(2026, 11, 5)),
                new OrdemFake(TipoManutencao.CORRETIVA, 250.50m, new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 14)),
                new OrdemFake(TipoManutencao.CORRETIVA, null, new DateOnly(2026, 11, 15), new DateOnly(2026, 11, 16)),
                new OrdemFake(TipoManutencao.PREVENTIVA, 80m, new DateOnly(2026, 11, 18), new DateOnly(2026, 11, 20), Ativa: false),
                new OrdemFake(TipoManutencao.PREVENTIVA, 500m, new DateOnly(2026, 10, 20), new DateOnly(2026, 10, 28)),
                new OrdemFake(TipoManutencao.CORRETIVA, 70m, new DateOnly(2026, 11, 19), null)
            };
        }

        /// <summary>Frota da locadora: 2 em manutencao, 5 locados, 3 disponiveis, 4 vendidos e 1 baixado (em operacao: 10).</summary>
        private static List<FrotaSituacaoContagem> FrotaDoTeste()
        {
            return new List<FrotaSituacaoContagem>
            {
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.MANUTENCAO, Quantidade = 2 },
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.LOCADO, Quantidade = 5 },
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.DISPONIVEL, Quantidade = 3 },
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.VENDIDO, Quantidade = 4 },
                new FrotaSituacaoContagem { Situacao = StatusVeiculo.BAIXADO, Quantidade = 1 }
            };
        }

        /// <summary>Cobranca recebida: de locacao (idLocacao) ou de venda (idVenda), com a data de pagamento informada.</summary>
        private static Pagamento Recebido(int id, int idLocacao, decimal valor, DateOnly pagamento, TipoPagamento tipo = TipoPagamento.DIARIA)
        {
            Pagamento cobranca = FabricaPagamentoFinanceiroDeTeste.Criar(id, tipo, StatusPagamento.PAGO, valor, pagamento, pagamento);
            cobranca.IdLocacao = idLocacao;
            cobranca.Locacao!.IdLocacao = idLocacao;

            return cobranca;
        }

        /// <summary>Recebido de venda (seminovo): origem venda, sem locacao.</summary>
        private static Pagamento RecebidoDeVenda(int id, int idVenda, decimal valor, DateOnly pagamento)
        {
            return FabricaPagamentoFinanceiroDeTeste.Criar(id, TipoPagamento.VENDA, StatusPagamento.PAGO, valor, pagamento, pagamento, idVenda: idVenda);
        }

        /// <summary>Recebidos do periodo atual (locacoes 300 e 200, venda 1000), do anterior (locacao 400), fora dos dois e uma caucao.</summary>
        private static List<Pagamento> RecebidosDoTeste()
        {
            return new List<Pagamento>
            {
                Recebido(1, 1, 300m, new DateOnly(2026, 11, 5)),
                Recebido(2, 2, 200m, new DateOnly(2026, 11, 10)),
                RecebidoDeVenda(3, 7, 1000m, new DateOnly(2026, 11, 12)),
                Recebido(4, 3, 400m, new DateOnly(2026, 10, 20)),
                Recebido(5, 4, 999m, new DateOnly(2026, 9, 30)),
                Recebido(6, 5, 50m, new DateOnly(2026, 11, 3), TipoPagamento.CAUCAO)
            };
        }

        private static CustoResultadoFrotaService CriarServico(
            IContextoEmpresa contexto,
            FakeResultadoFrotaRepository resultado,
            FakePainelFinanceiroRepository financeiro,
            FakeLogService log)
        {
            Dictionary<int, DadosPainelFake> dadosPainel = new Dictionary<int, DadosPainelFake>
            {
                [EmpresaDoTeste] = new DadosPainelFake { Frota = FrotaDoTeste() }
            };
            FakePainelRepository painel = new FakePainelRepository(contexto, dadosPainel);

            return new CustoResultadoFrotaService(resultado, financeiro, painel, contexto, new FakeRelogio(AgoraDoTeste), log);
        }

        private sealed record CenarioFrota(CustoResultadoFrotaService Servico, FakeResultadoFrotaRepository Resultado, FakePainelFinanceiroRepository Financeiro, FakeLogService Log);

        private static CenarioFrota CriarCenario(CargoFuncionario cargo)
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(EmpresaDoTeste, cargo);
            FakeResultadoFrotaRepository resultado = new FakeResultadoFrotaRepository(OrdensDoPeriodo());
            Dictionary<int, List<Pagamento>> pagamentos = new Dictionary<int, List<Pagamento>>
            {
                [EmpresaDoTeste] = RecebidosDoTeste()
            };
            FakePainelFinanceiroRepository financeiro = new FakePainelFinanceiroRepository(contexto, pagamentos);
            FakeLogService log = new FakeLogService();

            return new CenarioFrota(CriarServico(contexto, resultado, financeiro, log), resultado, financeiro, log);
        }

        [Fact]
        public async Task GestorDeFrota_NaoConsultaOsValores_ECamposDeValorSaemNulos()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.GESTOR_FROTA);
            cenario.Financeiro.FalharConsulta = true;

            ReturnCustoResultadoFrotaVO vo = await cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.False(vo.ValoresVisiveis);
            Assert.Null(vo.Faturamento);
            Assert.Equal(string.Empty, vo.FaturamentoStr);
            Assert.Null(vo.FaturamentoAnterior);
            Assert.Null(vo.VariacaoFaturamentoPercentual);
            Assert.Null(vo.FaturamentoLocacoes);
            Assert.Null(vo.FaturamentoSeminovos);
            Assert.Null(vo.PercentualLocacoes);
            Assert.Null(vo.PercentualSeminovos);
            Assert.Null(vo.TicketMedioLocacao);
            Assert.Null(vo.QuantidadeLocacoesFaturadas);
            Assert.Null(vo.PercentualCustoSobreFaturamento);
            Assert.Equal(350.50m, vo.CustoTotal);
            Assert.Equal(1, vo.OrdensAbertas);
        }

        [Fact]
        public async Task Administrador_VeOsValores_ECompara_OPeriodoAnterior()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.ADMINISTRADOR);

            ReturnCustoResultadoFrotaVO vo = await cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.True(vo.ValoresVisiveis);
            Assert.Equal(1500m, vo.Faturamento);
            Assert.Equal(StaticMethods.FormateToMonetary(1500m), vo.FaturamentoStr);
            Assert.Equal(500m, vo.FaturamentoLocacoes);
            Assert.Equal(1000m, vo.FaturamentoSeminovos);
            Assert.Equal(400m, vo.FaturamentoAnterior);
            Assert.Equal(275.0m, vo.VariacaoFaturamentoPercentual);
            Assert.Equal(33.3m, vo.PercentualLocacoes);
            Assert.Equal(66.7m, vo.PercentualSeminovos);
            Assert.Equal(100.0m, vo.PercentualLocacoes!.Value + vo.PercentualSeminovos!.Value);
            Assert.Equal(250.00m, vo.TicketMedioLocacao);
            Assert.Equal(2, vo.QuantidadeLocacoesFaturadas);
            Assert.Equal(23.4m, vo.PercentualCustoSobreFaturamento);
        }

        [Fact]
        public async Task CustoTotal_SomaOsDoisTipos_CustoNuloNaoSoma_E_IgnoraDesativadaEForaDoPeriodo()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.GESTOR_FROTA);

            ReturnCustoResultadoFrotaVO vo = await cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Equal(350.50m, vo.CustoTotal);
            Assert.Equal(StaticMethods.FormateToMonetary(350.50m), vo.CustoTotalStr);
            Assert.Equal(100m, vo.CustoPreventiva);
            Assert.Equal(250.50m, vo.CustoCorretiva);
            Assert.Equal(3, vo.QuantidadeOrdensEncerradas);
        }

        [Fact]
        public async Task TipoSemOrdem_ViraZero()
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(EmpresaDoTeste, CargoFuncionario.GESTOR_FROTA);
            FakeResultadoFrotaRepository resultado = new FakeResultadoFrotaRepository(new List<OrdemFake>
            {
                new OrdemFake(TipoManutencao.CORRETIVA, 40m, new DateOnly(2026, 11, 2), new DateOnly(2026, 11, 3))
            });
            FakePainelFinanceiroRepository financeiro = new FakePainelFinanceiroRepository(contexto, new Dictionary<int, List<Pagamento>>());
            FakeLogService log = new FakeLogService();
            CustoResultadoFrotaService servico = CriarServico(contexto, resultado, financeiro, log);

            ReturnCustoResultadoFrotaVO vo = await servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Equal(0m, vo.CustoPreventiva);
            Assert.Equal(StaticMethods.FormateToMonetary(0m), vo.CustoPreventivaStr);
            Assert.Equal(40m, vo.CustoCorretiva);
        }

        [Fact]
        public async Task OrdensAbertas_PorTipo_E_FrotaParada()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.GESTOR_FROTA);

            ReturnCustoResultadoFrotaVO vo = await cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Equal(1, vo.OrdensAbertas);
            Assert.Equal(0, vo.OrdensAbertasPreventivas);
            Assert.Equal(1, vo.OrdensAbertasCorretivas);
            Assert.Equal(2, vo.VeiculosEmManutencao);
            Assert.Equal(10, vo.TotalVeiculosEmOperacao);
            Assert.Equal(20.0m, vo.PercentualFrotaEmManutencao);
        }

        [Fact]
        public async Task TempoMedio_DasOrdensEncerradas_EFormatadoComVirgula()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.GESTOR_FROTA);

            ReturnCustoResultadoFrotaVO vo = await cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Equal<decimal?>(2.7m, vo.TempoMedioOficinaDias);
            Assert.Equal("2,7", vo.TempoMedioOficinaStr);
        }

        [Fact]
        public async Task SemOrdemEncerrada_TempoMedioSaiNuloEVazio()
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(EmpresaDoTeste, CargoFuncionario.GESTOR_FROTA);
            FakeResultadoFrotaRepository resultado = new FakeResultadoFrotaRepository(new List<OrdemFake>());
            FakePainelFinanceiroRepository financeiro = new FakePainelFinanceiroRepository(contexto, new Dictionary<int, List<Pagamento>>());
            FakeLogService log = new FakeLogService();
            CustoResultadoFrotaService servico = CriarServico(contexto, resultado, financeiro, log);

            ReturnCustoResultadoFrotaVO vo = await servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Null(vo.TempoMedioOficinaDias);
            Assert.Equal(string.Empty, vo.TempoMedioOficinaStr);
            Assert.Equal(0, vo.QuantidadeOrdensEncerradas);
            Assert.Equal(0m, vo.CustoTotal);
        }

        [Fact]
        public async Task VariacaoComAnteriorZero_E_Nula()
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(EmpresaDoTeste, CargoFuncionario.ADMINISTRADOR);
            FakeResultadoFrotaRepository resultado = new FakeResultadoFrotaRepository(OrdensDoPeriodo());
            FakePainelFinanceiroRepository financeiro = new FakePainelFinanceiroRepository(contexto, new Dictionary<int, List<Pagamento>>
            {
                [EmpresaDoTeste] = new List<Pagamento> { Recebido(1, 1, 300m, new DateOnly(2026, 11, 5)) }
            });
            FakeLogService log = new FakeLogService();
            CustoResultadoFrotaService servico = CriarServico(contexto, resultado, financeiro, log);

            ReturnCustoResultadoFrotaVO vo = await servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Equal(0m, vo.FaturamentoAnterior);
            Assert.Null(vo.VariacaoFaturamentoPercentual);
        }

        [Fact]
        public async Task SemDatas_UsaOPadraoDoDiaUmAteHoje_ComPeriodoAnteriorDeMesmaDuracao()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.GESTOR_FROTA);

            ReturnCustoResultadoFrotaVO vo = await cenario.Servico.ObterCustoResultadoAsync(new FiltroPainelFinanceiroVO());

            Assert.Equal(new DateOnly(2026, 11, 1), vo.De);
            Assert.Equal(new DateOnly(2026, 11, 21), vo.Ate);
            Assert.Equal(DataPadraoDeInicio, vo.DeStr);
            Assert.Equal(DataPadraoDeHoje, vo.AteStr);
            Assert.Equal(21, vo.DiasPeriodo);
            Assert.Equal(new DateOnly(2026, 10, 11), vo.DeAnterior);
            Assert.Equal(new DateOnly(2026, 10, 31), vo.AteAnterior);
        }

        /// <summary>Cobranca recebida de uma locacao com as datas de retirada e de devolucao prevista informadas.</summary>
        private static Pagamento RecebidoComDatas(int id, int idLocacao, decimal valor, DateOnly pagamento, DateTime retirada, DateTime prevista, TipoPagamento tipo = TipoPagamento.DIARIA)
        {
            Pagamento cobranca = Recebido(id, idLocacao, valor, pagamento, tipo);
            cobranca.Locacao!.DataRetirada = retirada;
            cobranca.Locacao!.DataDevolucaoPrevista = prevista;

            return cobranca;
        }

        [Fact]
        public async Task GestorDeFrota_NaoConsultaAsLocacoesRecebidas_EDuracaoSaiNulaEVazia()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.GESTOR_FROTA);

            ReturnCustoResultadoFrotaVO vo = await cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Empty(cenario.Financeiro.ChamadasListarPeriodos);
            Assert.Null(vo.DuracaoMediaDiarias);
            Assert.Equal(string.Empty, vo.DuracaoMediaDiariasStr);
        }

        [Fact]
        public async Task Administrador_ConsultaAsLocacoesUmaVez_NoPeriodoAtual()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.ADMINISTRADOR);

            await cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Single(cenario.Financeiro.ChamadasListarPeriodos);
            Assert.Equal((new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 21)), cenario.Financeiro.ChamadasListarPeriodos[0]);
        }

        /// <summary>
        /// Diarias pela conta de DateOnly (retirada 23:00 de 02/11 e devolucao prevista 01:00 de 04/11 dao 2; a hora nao entra) e
        /// uma locacao so conta uma vez, mesmo com duas cobrancas pagas (1 e 2 dao 2 diarias cada; a 3 da 0).
        /// </summary>
        [Fact]
        public async Task DuracaoMedia_ContaAsDiariasPorDataEUmaVezPorLocacao()
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(EmpresaDoTeste, CargoFuncionario.ADMINISTRADOR);
            FakeResultadoFrotaRepository resultado = new FakeResultadoFrotaRepository(OrdensDoPeriodo());
            FakePainelFinanceiroRepository financeiro = new FakePainelFinanceiroRepository(contexto, new Dictionary<int, List<Pagamento>>
            {
                [EmpresaDoTeste] = new List<Pagamento>
                {
                    RecebidoComDatas(1, 1, 300m, new DateOnly(2026, 11, 5), new DateTime(2026, 11, 2, 23, 0, 0), new DateTime(2026, 11, 4, 1, 0, 0)),
                    RecebidoComDatas(2, 1, 50m, new DateOnly(2026, 11, 6), new DateTime(2026, 11, 2, 23, 0, 0), new DateTime(2026, 11, 4, 1, 0, 0), TipoPagamento.COBRANCA_EXTRA),
                    RecebidoComDatas(3, 2, 200m, new DateOnly(2026, 11, 10), new DateTime(2026, 11, 5, 10, 0, 0), new DateTime(2026, 11, 5, 18, 0, 0))
                }
            });
            FakeLogService log = new FakeLogService();
            CustoResultadoFrotaService servico = CriarServico(contexto, resultado, financeiro, log);

            ReturnCustoResultadoFrotaVO vo = await servico.ObterCustoResultadoAsync(PeriodoDeNovembro());

            Assert.Equal(1.0m, vo.DuracaoMediaDiarias);
            Assert.Equal("1,0", vo.DuracaoMediaDiariasStr);
            Assert.Equal(2, vo.QuantidadeLocacoesFaturadas);
        }

        [Fact]
        public async Task FalhaNaListagemDosPeriodos_RegistraOLogERelanca()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.ADMINISTRADOR);
            cenario.Financeiro.FalharListagemPeriodos = true;

            await Assert.ThrowsAnyAsync<Exception>(() => cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro()));

            Assert.Contains(cenario.Log.Entries, entrada => entrada.StartsWith(ConstantsMessage.ErroConsultarCustoResultadoFrota, StringComparison.Ordinal));
        }

        [Fact]
        public async Task FalhaDeConsulta_RegistraOLogERelanca()
        {
            CenarioFrota cenario = CriarCenario(CargoFuncionario.GESTOR_FROTA);
            cenario.Resultado.FalharConsulta = true;

            await Assert.ThrowsAnyAsync<Exception>(() => cenario.Servico.ObterCustoResultadoAsync(PeriodoDeNovembro()));

            Assert.Contains(cenario.Log.Entries, entrada => entrada.StartsWith(ConstantsMessage.ErroConsultarCustoResultadoFrota, StringComparison.Ordinal));
        }
    }
}
