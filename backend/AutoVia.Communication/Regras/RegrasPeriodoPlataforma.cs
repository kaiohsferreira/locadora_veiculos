using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using System;

namespace AutoVia.Communication.Regras
{
    /// <summary>
    /// Regra pura do periodo das consultas da plataforma (alugueis, vendas e visao geral). Sem acesso a dados e sem relogio: o
    /// "hoje" entra por parametro (o chamador le IRelogio.Agora uma vez por requisicao). Fica na Communication porque o validador
    /// FluentValidation a usa antes da action.
    /// </summary>
    public static class RegrasPeriodoPlataforma
    {
        /// <summary>
        /// Devolve a mensagem do primeiro erro do periodo, ou nulo quando o periodo e valido (ou ausente). Ordem de avaliacao: (1)
        /// de e ate juntos ou nenhum; (2) faixa de ano 2000 a 2099, antes de qualquer soma de meses ou dias; (3) de nao passa de
        /// ate; (4) ate nao passa de de mais 12 meses menos 1 dia.
        /// </summary>
        public static string? ErroDoPeriodo(DateOnly? de, DateOnly? ate)
        {
            if (de.HasValue != ate.HasValue)
            {
                return ConstantsMessage.ErroPeriodoFinanceiroIncompleto;
            }

            if (!de.HasValue || !ate.HasValue)
            {
                return null;
            }

            if (!DentroDaFaixaDeAnos(de.Value) || !DentroDaFaixaDeAnos(ate.Value))
            {
                return ConstantsMessage.ErroRequisicaoInvalida;
            }

            if (de.Value > ate.Value)
            {
                return ConstantsMessage.ErroPeriodoFinanceiroIntervalo;
            }

            DateOnly limite = de.Value.AddMonths(ConstantsValues.MesesPeriodoMaximoPlataforma).AddDays(-1);

            if (ate.Value > limite)
            {
                return string.Format(ConstantsMessage.ErroPlataformaPeriodoLimite, ConstantsValues.MesesPeriodoMaximoPlataforma);
            }

            return null;
        }

        /// <summary>
        /// Periodo das listas. Com as duas datas, vale o periodo informado. Sem datas: situacao em aberto nao tem limite de data
        /// (devolve nulo); qualquer outro caso, os ultimos 30 dias contando hoje.
        /// </summary>
        public static PeriodoPlataforma? ResolverParaLista(DateOnly? de, DateOnly? ate, bool situacaoEmAberto, DateOnly hoje)
        {
            if (de.HasValue && ate.HasValue)
            {
                return new PeriodoPlataforma { De = de.Value, Ate = ate.Value };
            }

            if (situacaoEmAberto)
            {
                return null;
            }

            return UltimosDias(hoje);
        }

        /// <summary>Periodo da visao geral: com as duas datas, vale o informado; sem datas, os ultimos 30 dias contando hoje (nunca nulo).</summary>
        public static PeriodoPlataforma ResolverParaVisao(DateOnly? de, DateOnly? ate, DateOnly hoje)
        {
            if (de.HasValue && ate.HasValue)
            {
                return new PeriodoPlataforma { De = de.Value, Ate = ate.Value };
            }

            return UltimosDias(hoje);
        }

        /// <summary>Reserva em aberto: ATIVA ou CONFIRMADA.</summary>
        public static bool EmAberto(StatusReserva? situacao)
        {
            return situacao == StatusReserva.ATIVA || situacao == StatusReserva.CONFIRMADA;
        }

        /// <summary>Locacao em aberto: EM_ANDAMENTO ou ATRASADA.</summary>
        public static bool EmAberto(StatusLocacao? situacao)
        {
            return situacao == StatusLocacao.EM_ANDAMENTO || situacao == StatusLocacao.ATRASADA;
        }

        /// <summary>Proposta em aberto: somente ENVIADA.</summary>
        public static bool EmAberto(StatusPropostaCompra? situacao)
        {
            return situacao == StatusPropostaCompra.ENVIADA;
        }

        /// <summary>Confere a faixa de anos aceita (2000 a 2099); fora dela o valor nao chega a soma de meses ou dias.</summary>
        private static bool DentroDaFaixaDeAnos(DateOnly data)
        {
            return data.Year >= ConstantsValues.AnoMinimoPeriodoPlataforma && data.Year <= ConstantsValues.AnoMaximoPeriodoPlataforma;
        }

        /// <summary>Os ultimos dias do padrao, contando hoje: de = hoje menos 29 dias, ate = hoje.</summary>
        private static PeriodoPlataforma UltimosDias(DateOnly hoje)
        {
            return new PeriodoPlataforma
            {
                De = hoje.AddDays(-(ConstantsValues.DiasPeriodoPadraoPlataforma - 1)),
                Ate = hoje
            };
        }
    }
}
