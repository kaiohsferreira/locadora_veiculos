/**
 * Regras de exibição da tela 10 (custo de manutenção e resultado da frota). Funções puras, sem React.
 * Não há regra de negócio aqui: os números, as variações, os percentuais e o tempo médio já vêm prontos do servidor.
 * Estas funções só escolhem quais blocos aparecem e como o número é mostrado.
 */
import { VALOR_AUSENTE } from '@/lib/formatters';
import { formatarVariacaoPercentual, formatarPercentual } from '@/lib/formatadoresPainel';
import {
  MENSAGEM_CUSTO_VAZIO_COM_VALORES,
  MENSAGEM_CUSTO_VAZIO_SEM_VALORES,
  mensagemCustoDiariasTexto,
  mensagemCustoDiasTexto,
} from '@/lib/mensagensCustoResultadoFrota';
import type { ReturnCustoResultadoFrotaVO } from '@/types/custoResultadoFrota';

/** Cartões da grade. Faturamento e ticket dependem de valores; custo e imobilização aparecem para todos. */
export type CartaoCustoResultado = 'faturamento' | 'ticket' | 'custo' | 'imobilizacao';

/**
 * Quais cartões aparecem. Sem valores (cargo sem permissão), faturamento e ticket saem; a grade continua de quatro colunas
 * no desenho, então quem sobra ocupa as primeiras posições sem espaço vazio de texto.
 */
export function cartoesVisiveis(valoresVisiveis: boolean): CartaoCustoResultado[] {
  return valoresVisiveis ? ['faturamento', 'ticket', 'custo', 'imobilizacao'] : ['custo', 'imobilizacao'];
}

/** Variação contra o período anterior: "+14,2%", "-3,5%", "0%". Período anterior zero ou sem valores vira o traço. */
export function textoVariacao(variacao: number | null): string {
  return formatarVariacaoPercentual(variacao) ?? VALOR_AUSENTE;
}

/**
 * Percentual com uma casa: "7,8%", "2,8%". Sem base (nulo), traço. Serve à receita (custo sobre faturamento e a
 * composição) e à frota (veículos em oficina).
 */
export function textoPercentual(percentual: number | null): string {
  return formatarPercentual(percentual, 1);
}

/**
 * O selo "% da receita" aparece para quem vê valores, mesmo sem percentual: "% da receita" é custo ÷ recebido, e o traço
 * entra quando o recebido é zero (o servidor manda o percentual nulo). Quem não vê valores não tem o selo.
 */
export function mostrarSeloReceita(dados: ReturnCustoResultadoFrotaVO): boolean {
  return dados.valoresVisiveis;
}

/** Largura de uma barra da composição: entre 0 e 100; nulo (sem receita) vira zero. */
export function percentualDaBarra(percentual: number | null): number {
  if (percentual === null || !Number.isFinite(percentual)) return 0;
  return Math.min(100, Math.max(0, percentual));
}

/** Larguras das duas barras da composição, pelos percentuais do servidor. */
export function larguraDasBarras(dados: ReturnCustoResultadoFrotaVO): { locacoes: number; seminovos: number } {
  return {
    locacoes: percentualDaBarra(dados.percentualLocacoes),
    seminovos: percentualDaBarra(dados.percentualSeminovos),
  };
}
/**
 * Tempo médio na oficina: "3,4 dias", "1,0 dia" (só para exatamente um dia), "0,0 dias". Sem ordem encerrada no período
 * (nulo), traço. O número vem do servidor já com a vírgula.
 */
export function textoTempoMedioOficina(dias: number | null, texto: string): string {
  if (dias === null) return VALOR_AUSENTE;
  return mensagemCustoDiasTexto(texto, dias === 1);
}

/**
 * Duração média de contrato na pílula do ticket: "4,2 diárias", "1,0 diária" (só para exatamente 1), "0,0 diárias". Sem
 * locação faturada (número nulo), traço. Se o servidor não mandar o número ou o texto (nulo, ausente ou vazio), mostra o
 * traço. O número vem do servidor já com a vírgula; a tela não arredonda nem recalcula.
 */
export function textoDuracaoMedia(dias: number | null | undefined, texto: string | null | undefined): string {
  if (dias === null || dias === undefined) return VALOR_AUSENTE;
  if (texto === null || texto === undefined || texto.trim() === '') return VALOR_AUSENTE;
  return mensagemCustoDiariasTexto(texto, dias === 1);
}

/**
 * Texto que o servidor manda formatado, ou o traço quando veio vazio ou nulo. Aceita nulo e ausente de propósito: se um
 * campo `...Str` vier nulo, a tela mostra o traço em vez de quebrar.
 */
export function valorOuAusente(texto: string | null | undefined): string {
  return texto === null || texto === undefined || texto.trim() === '' ? VALOR_AUSENTE : texto;
}

/**
 * Aviso de período vazio, sem ordem encerrada. Com ordem encerrada, não há aviso. Quem vê valores e não teve receita
 * recebe o aviso que cita os dois; quem não vê valores recebe só o da ordem (sem falar em receita).
 */
export function avisoPeriodoVazio(dados: ReturnCustoResultadoFrotaVO): string | null {
  if (dados.quantidadeOrdensEncerradas > 0) return null;
  if (dados.valoresVisiveis && dados.faturamento === 0) return MENSAGEM_CUSTO_VAZIO_COM_VALORES;
  return MENSAGEM_CUSTO_VAZIO_SEM_VALORES;
}
