/**
 * Custo de manutenção e resultado da frota (tela 10, contrato custo-resultado-frota v1). Datas em "AAAA-MM-DD" (DateOnly).
 * As datas de texto ("dd/MM/yyyy") e os valores em reais vêm prontos do servidor (campos ...Str) e não passam por Date.
 * Quando o cargo não vê valores (valoresVisiveis falso), faturamento, ticket, composição, variação e percentual sobre a receita
 * vêm nulos, e os textos (Str) desses campos vêm vazios. Custo e imobilização continuam com valor.
 */

/** Período escolhido no seletor (AAAA-MM-DD, inclusive nas duas pontas). */
export interface PeriodoCustoResultado {
  de: string;
  ate: string;
}

/** Resposta de GET /api/painel/custo-resultado-frota (ReturnCustoResultadoFrotaVO). */
export interface ReturnCustoResultadoFrotaVO {
  de: string;
  ate: string;
  deStr: string;
  ateStr: string;
  diasPeriodo: number;
  deAnterior: string;
  ateAnterior: string;
  deAnteriorStr: string;
  ateAnteriorStr: string;
  valoresVisiveis: boolean;
  faturamento: number | null;
  faturamentoStr: string;
  faturamentoAnterior: number | null;
  faturamentoAnteriorStr: string;
  /** Pode ser negativo. Nulo quando o período anterior é zero ou não há valores. */
  variacaoFaturamentoPercentual: number | null;
  faturamentoLocacoes: number | null;
  faturamentoLocacoesStr: string;
  faturamentoSeminovos: number | null;
  faturamentoSeminovosStr: string;
  percentualLocacoes: number | null;
  percentualSeminovos: number | null;
  ticketMedioLocacao: number | null;
  ticketMedioLocacaoStr: string;
  quantidadeLocacoesFaturadas: number | null;
  /** Diárias contratadas, em média por locação faturada. Nulo quando valores não são visíveis ou não há locação faturada. */
  duracaoMediaDiarias: number | null;
  /** Mesmo número em pt-BR, com uma casa (ex.: "4,2"). Vazio quando nulo. Sem a palavra "diárias" (o texto fica no front). */
  duracaoMediaDiariasStr: string;
  custoTotal: number;
  custoTotalStr: string;
  custoPreventiva: number;
  custoPreventivaStr: string;
  custoCorretiva: number;
  custoCorretivaStr: string;
  quantidadeOrdensEncerradas: number;
  percentualCustoSobreFaturamento: number | null;
  veiculosEmManutencao: number;
  totalVeiculosEmOperacao: number;
  percentualFrotaEmManutencao: number;
  ordensAbertas: number;
  ordensAbertasPreventivas: number;
  ordensAbertasCorretivas: number;
  /** Dias, com uma casa decimal. Nulo quando nenhuma ordem foi encerrada no período. */
  tempoMedioOficinaDias: number | null;
  tempoMedioOficinaStr: string;
}
