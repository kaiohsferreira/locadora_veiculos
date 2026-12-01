using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace AutoVia.Core.Regras
{
    /// <summary>
    /// Regras da tela 10 (custo e resultado da frota, lote 4 de 30/11/2026), sem acesso a dados e sem relogio (a data de hoje
    /// entra por parametro). Periodo padrao: do dia 1 do mes ate hoje, inclusive (diferente do painel financeiro, que vai ate o
    /// fim do mes). Periodo anterior: mesma duracao, imediatamente antes. Percentuais e variacao com uma casa, AwayFromZero, e
    /// nulos quando o denominador e zero. Tempo medio: media, em dias corridos, de (saida - entrada) das ordens encerradas.
    /// </summary>
    public static class RegrasCustoResultadoFrota
    {
        /// <summary>Periodo usado na consulta: o informado quando vieram as duas datas; senao, o periodo padrao de hoje. A validacao de um so lado ja foi feita pelo validador.</summary>
        public static (DateOnly De, DateOnly Ate) ResolverPeriodo(DateOnly? de, DateOnly? ate, DateOnly hoje)
        {
            if (de.HasValue && ate.HasValue)
            {
                return (de.Value, ate.Value);
            }

            return PeriodoPadrao(hoje);
        }

        /// <summary>Periodo padrao: do dia 1 do mes de hoje ate hoje, inclusive (no dia 1 o periodo tem um dia).</summary>
        public static (DateOnly De, DateOnly Ate) PeriodoPadrao(DateOnly hoje)
        {
            DateOnly inicioDoMes = new DateOnly(hoje.Year, hoje.Month, ConstantsValues.PrimeiroDiaDoMes);

            return (inicioDoMes, hoje);
        }

        /// <summary>
        /// Periodo anterior de mesma duracao: termina um dia antes do inicio e comeca duracao dias antes. Quando nao ha dias
        /// suficientes antes de 'de' (perto do primeiro dia do calendario), o periodo anterior e ENCURTADO ate esse primeiro dia;
        /// se 'de' ja e o primeiro dia, o anterior fica nele mesmo. Assim nunca ha estouro de data.
        /// </summary>
        public static (DateOnly De, DateOnly Ate) PeriodoAnterior(DateOnly de, DateOnly ate)
        {
            int duracaoDias = DiasDoPeriodo(de, ate);
            int primeiroDiaDoCalendario = DateOnly.MinValue.DayNumber;
            DateOnly ateAnterior = de.DayNumber == primeiroDiaDoCalendario ? de : de.AddDays(-1);
            int numeroDoInicioAnterior = Math.Max(primeiroDiaDoCalendario, de.DayNumber - duracaoDias);
            DateOnly deAnterior = DateOnly.FromDayNumber(numeroDoInicioAnterior);

            return (deAnterior, ateAnterior);
        }

        /// <summary>Dias do periodo, inclusive nos dois lados: a data final menos a inicial, mais um.</summary>
        public static int DiasDoPeriodo(DateOnly de, DateOnly ate)
        {
            return ate.DayNumber - de.DayNumber + 1;
        }

        /// <summary>Percentual de uma parte sobre o total, com uma casa. Nulo quando o total nao e positivo.</summary>
        public static decimal? PercentualSobre(decimal parte, decimal total)
        {
            if (total <= 0m)
            {
                return null;
            }

            decimal percentual = parte * ConstantsValues.TotalPercentual / total;

            return Math.Round(percentual, ConstantsValues.CasasDecimaisPercentualVisaoGeral, MidpointRounding.AwayFromZero);
        }

        /// <summary>Complemento de um percentual ate cem (a composicao de receita fecha em cem). Nulo quando o percentual e nulo.</summary>
        public static decimal? PercentualComplementar(decimal? percentual)
        {
            if (!percentual.HasValue)
            {
                return null;
            }

            return ConstantsValues.TotalPercentual - percentual.Value;
        }

        /// <summary>Variacao do faturamento contra o periodo anterior, em percentual com uma casa (pode ser negativa). Nula quando o anterior nao e positivo.</summary>
        public static decimal? CalcularVariacaoPercentual(decimal atual, decimal anterior)
        {
            if (anterior <= 0m)
            {
                return null;
            }

            decimal variacao = (atual - anterior) * ConstantsValues.TotalPercentual / anterior;

            return Math.Round(variacao, ConstantsValues.CasasDecimaisPercentualVisaoGeral, MidpointRounding.AwayFromZero);
        }

        /// <summary>
        /// Tempo medio na oficina, em dias corridos: media de (saida - entrada) das ordens, com uma casa, AwayFromZero. Mesmo dia
        /// vale zero. Nulo quando nao ha nenhuma ordem encerrada no periodo.
        /// </summary>
        public static decimal? TempoMedioEmDias(IReadOnlyCollection<(DateOnly Entrada, DateOnly Saida)> ordens)
        {
            if (ordens.Count == 0)
            {
                return null;
            }

            decimal soma = ordens.Sum(x => (decimal)(x.Saida.DayNumber - x.Entrada.DayNumber));
            decimal media = soma / ordens.Count;

            return Math.Round(media, ConstantsValues.CasasDecimaisTempoMedioOficina, MidpointRounding.AwayFromZero);
        }

        /// <summary>
        /// Duracao media, em diarias, das locacoes faturadas no periodo: uma diaria por locacao (lista de diarias ja calculadas
        /// pela conta da cobranca da DIARIA). Diaria negativa conta zero. Media com uma casa, AwayFromZero. Nula quando a lista
        /// esta vazia; todas com zero dao zero.
        /// </summary>
        public static decimal? DuracaoMediaEmDiarias(IReadOnlyCollection<int> diariasPorLocacao)
        {
            if (diariasPorLocacao.Count == 0)
            {
                return null;
            }

            decimal soma = diariasPorLocacao.Sum(x => (decimal)Math.Max(0, x));
            decimal media = soma / diariasPorLocacao.Count;

            return Math.Round(media, ConstantsValues.CasasDecimaisDuracaoMediaLocacao, MidpointRounding.AwayFromZero);
        }

        /// <summary>Custo somado de um tipo de ordem; custo nulo nao soma e tipo sem ordem com custo vira zero.</summary>
        public static decimal SomarCustoDoTipo(IEnumerable<CustoManutencaoTipoRegistro> custos, TipoManutencao tipo)
        {
            return custos.Where(x => x.Tipo == tipo).Sum(x => x.Custo ?? 0m);
        }

        /// <summary>Quantidade de ordens abertas de um tipo; tipo sem ordem aberta vira zero.</summary>
        public static int ContarAbertasDoTipo(IEnumerable<OrdensAbertasTipoRegistro> abertas, TipoManutencao tipo)
        {
            return abertas.Where(x => x.Tipo == tipo).Sum(x => x.Quantidade);
        }

        /// <summary>Tempo medio com uma casa e virgula decimal (cultura padrao do projeto), ou texto vazio quando nao ha ordem encerrada.</summary>
        public static string FormatarTempoMedio(decimal? tempoMedio)
        {
            return FormatarUmaCasaPtBr(tempoMedio);
        }

        /// <summary>Duracao media em diarias com uma casa e virgula (ex.: 4,2), sem a palavra diarias; texto vazio quando nula.</summary>
        public static string FormatarDuracaoMedia(decimal? duracaoMedia)
        {
            return FormatarUmaCasaPtBr(duracaoMedia);
        }

        /// <summary>Numero com uma casa decimal e virgula (cultura padrao do projeto); texto vazio quando nulo.</summary>
        private static string FormatarUmaCasaPtBr(decimal? valor)
        {
            if (!valor.HasValue)
            {
                return string.Empty;
            }

            CultureInfo cultura = CultureInfo.GetCultureInfo(ConstantsValues.CulturaPadrao);

            return valor.Value.ToString(ConstantsValues.FormatoNumeroUmaCasa, cultura);
        }
    }
}
