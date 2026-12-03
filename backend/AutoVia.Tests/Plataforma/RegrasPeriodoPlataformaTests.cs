using AutoVia.Communication.Enums;
using AutoVia.Communication.Regras;
using AutoVia.Helpers;
using System;
using Xunit;

namespace AutoVia.Tests.Plataforma
{
    /// <summary>
    /// Regra unica do periodo das consultas da plataforma (RegrasPeriodoPlataforma): de e ate juntos ou nenhum, faixa de anos antes
    /// de qualquer soma, de nao passa de ate, 12 meses no limite e no dia seguinte, periodo padrao de 30 dias contando hoje e a
    /// lista em aberto sem limite de data. Hoje entra por parametro (regra pura, sem relogio).
    /// </summary>
    public class RegrasPeriodoPlataformaTests
    {
        private static readonly DateOnly HojeDeTeste = new DateOnly(2026, 12, 2);

        [Fact]
        public void SemDatas_NaoTemErro()
        {
            Assert.Null(RegrasPeriodoPlataforma.ErroDoPeriodo(null, null));
        }

        [Fact]
        public void SoUmaData_EhIncompleto()
        {
            Assert.Equal(ConstantsMessage.ErroPeriodoFinanceiroIncompleto, RegrasPeriodoPlataforma.ErroDoPeriodo(new DateOnly(2026, 1, 1), null));
            Assert.Equal(ConstantsMessage.ErroPeriodoFinanceiroIncompleto, RegrasPeriodoPlataforma.ErroDoPeriodo(null, new DateOnly(2026, 1, 1)));
        }

        [Fact]
        public void DeMaiorQueAte_EhIntervalo()
        {
            Assert.Equal(ConstantsMessage.ErroPeriodoFinanceiroIntervalo, RegrasPeriodoPlataforma.ErroDoPeriodo(new DateOnly(2026, 2, 1), new DateOnly(2026, 1, 31)));
        }

        [Fact]
        public void DozeMesesNoLimite_EhValido()
        {
            DateOnly de = new DateOnly(2026, 1, 1);

            Assert.Null(RegrasPeriodoPlataforma.ErroDoPeriodo(de, new DateOnly(2026, 12, 31)));
        }

        [Fact]
        public void UmDiaAlemDeDozeMeses_EhLimite_ComOValorDaConstante()
        {
            DateOnly de = new DateOnly(2026, 1, 1);

            string? erro = RegrasPeriodoPlataforma.ErroDoPeriodo(de, new DateOnly(2027, 1, 1));

            Assert.Equal(string.Format(ConstantsMessage.ErroPlataformaPeriodoLimite, ConstantsValues.MesesPeriodoMaximoPlataforma), erro);
            Assert.Equal(12, ConstantsValues.MesesPeriodoMaximoPlataforma);
        }

        /// <summary>Inicio em 29 de fevereiro: o ultimo dia permitido e 27 de fevereiro do ano seguinte (28 de fevereiro ja passa de 12 meses).</summary>
        [Fact]
        public void InicioEm29DeFevereiro_UltimoDiaPermitidoEh27DeFevereiroDoAnoSeguinte()
        {
            DateOnly de = new DateOnly(2024, 2, 29);

            Assert.Null(RegrasPeriodoPlataforma.ErroDoPeriodo(de, new DateOnly(2025, 2, 27)));
            Assert.Equal(string.Format(ConstantsMessage.ErroPlataformaPeriodoLimite, ConstantsValues.MesesPeriodoMaximoPlataforma), RegrasPeriodoPlataforma.ErroDoPeriodo(de, new DateOnly(2025, 2, 28)));
        }

        /// <summary>Inicio em 31 de marco: o ultimo dia permitido e 30 de marco do ano seguinte (31 de marco ja passa de 12 meses).</summary>
        [Fact]
        public void InicioEm31DeMarco_UltimoDiaPermitidoEh30DeMarcoDoAnoSeguinte()
        {
            DateOnly de = new DateOnly(2023, 3, 31);

            Assert.Null(RegrasPeriodoPlataforma.ErroDoPeriodo(de, new DateOnly(2024, 3, 30)));
            Assert.Equal(string.Format(ConstantsMessage.ErroPlataformaPeriodoLimite, ConstantsValues.MesesPeriodoMaximoPlataforma), RegrasPeriodoPlataforma.ErroDoPeriodo(de, new DateOnly(2024, 3, 31)));
        }

        [Fact]
        public void DataDeAnoAbaixoDe2000_EhRequisicaoInvalida()
        {
            Assert.Equal(ConstantsMessage.ErroRequisicaoInvalida, RegrasPeriodoPlataforma.ErroDoPeriodo(new DateOnly(1999, 12, 31), new DateOnly(2000, 1, 1)));
        }

        [Fact]
        public void DataExtremaDeAno9999_EhRequisicaoInvalida_SemEstouro()
        {
            DateOnly extrema = new DateOnly(9999, 12, 31);

            Assert.Equal(ConstantsMessage.ErroRequisicaoInvalida, RegrasPeriodoPlataforma.ErroDoPeriodo(extrema, extrema));
        }

        [Fact]
        public void UltimoDiaDaFaixa_2099_EhValido()
        {
            DateOnly ultimo = new DateOnly(2099, 12, 31);

            Assert.Null(RegrasPeriodoPlataforma.ErroDoPeriodo(ultimo, ultimo));
        }

        [Fact]
        public void ListaEmAberto_SemDatas_NaoTemLimiteDeData()
        {
            Assert.Null(RegrasPeriodoPlataforma.ResolverParaLista(null, null, true, HojeDeTeste));
        }

        [Fact]
        public void ListaSemAberto_SemDatas_ValeUltimosTrintaDias()
        {
            PeriodoPlataforma? periodo = RegrasPeriodoPlataforma.ResolverParaLista(null, null, false, HojeDeTeste);

            Assert.NotNull(periodo);
            Assert.Equal(HojeDeTeste.AddDays(-29), periodo!.De);
            Assert.Equal(HojeDeTeste, periodo.Ate);
        }

        [Fact]
        public void PadraoDeTrintaDias_ComecaEmHojeMenos29()
        {
            Assert.Equal(new DateOnly(2026, 11, 3), HojeDeTeste.AddDays(-(ConstantsValues.DiasPeriodoPadraoPlataforma - 1)));

            PeriodoPlataforma periodo = RegrasPeriodoPlataforma.ResolverParaVisao(null, null, HojeDeTeste);

            Assert.Equal(new DateOnly(2026, 11, 3), periodo.De);
            Assert.Equal(HojeDeTeste, periodo.Ate);
        }

        [Fact]
        public void ListaComDatas_ValemAsDatas_MesmoEmAberto()
        {
            DateOnly de = new DateOnly(2026, 1, 1);
            DateOnly ate = new DateOnly(2026, 1, 31);

            PeriodoPlataforma? periodo = RegrasPeriodoPlataforma.ResolverParaLista(de, ate, true, HojeDeTeste);

            Assert.NotNull(periodo);
            Assert.Equal(de, periodo!.De);
            Assert.Equal(ate, periodo.Ate);
        }

        [Fact]
        public void Visao_SemDatas_NuncaE_Nulo()
        {
            Assert.NotNull(RegrasPeriodoPlataforma.ResolverParaVisao(null, null, HojeDeTeste));
        }

        [Fact]
        public void EmAberto_Reserva_SoAtivaOuConfirmada()
        {
            Assert.True(RegrasPeriodoPlataforma.EmAberto(StatusReserva.ATIVA));
            Assert.True(RegrasPeriodoPlataforma.EmAberto(StatusReserva.CONFIRMADA));
            Assert.False(RegrasPeriodoPlataforma.EmAberto(StatusReserva.CANCELADA));
            Assert.False(RegrasPeriodoPlataforma.EmAberto(StatusReserva.CONCLUIDA));
            Assert.False(RegrasPeriodoPlataforma.EmAberto((StatusReserva?)null));
        }

        [Fact]
        public void EmAberto_Locacao_EmAndamentoOuAtrasada()
        {
            Assert.True(RegrasPeriodoPlataforma.EmAberto(StatusLocacao.EM_ANDAMENTO));
            Assert.True(RegrasPeriodoPlataforma.EmAberto(StatusLocacao.ATRASADA));
            Assert.False(RegrasPeriodoPlataforma.EmAberto(StatusLocacao.FINALIZADA));
            Assert.False(RegrasPeriodoPlataforma.EmAberto(StatusLocacao.CANCELADA));
        }

        [Fact]
        public void EmAberto_Proposta_SoEnviada()
        {
            Assert.True(RegrasPeriodoPlataforma.EmAberto(StatusPropostaCompra.ENVIADA));
            Assert.False(RegrasPeriodoPlataforma.EmAberto(StatusPropostaCompra.ACEITA));
            Assert.False(RegrasPeriodoPlataforma.EmAberto(StatusPropostaCompra.RECUSADA));
            Assert.False(RegrasPeriodoPlataforma.EmAberto(StatusPropostaCompra.CANCELADA));
        }
    }
}
