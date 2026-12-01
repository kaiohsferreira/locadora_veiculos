import type { QueryKey } from '@tanstack/react-query';
import { CHAVE_MANUTENCOES } from '@/features/manutencao/hooks/chavesManutencao';
import type { PeriodoCustoResultado } from '@/types/custoResultadoFrota';
import type { TipoManutencao } from '@/types/enums';

/** Nome da consulta do resultado da frota, dentro da família de manutenção. */
export const CHAVE_CUSTO_RESULTADO_FROTA = 'custo-resultado';

/** Nome da contagem de ordens por tipo (números dos filtros), dentro da família de manutenção. */
export const CHAVE_CONTAGEM_ORDENS_POR_TIPO = 'contagem-por-tipo';

/**
 * Contagem de ordens de um tipo com a busca aplicada (filtros da tabela). Fica dentro da família CHAVE_MANUTENCOES: abrir
 * ou encerrar uma ordem invalida esta chave junto com a lista, e as contagens refazem a consulta.
 */
export function chaveContagemOrdensPorTipo(tipo: TipoManutencao, busca: string): QueryKey {
  return [CHAVE_MANUTENCOES, CHAVE_CONTAGEM_ORDENS_POR_TIPO, { tipo, busca }];
}

/**
 * Chave do resultado do período. Fica dentro da família CHAVE_MANUTENCOES: abrir ou encerrar uma ordem invalida esta
 * chave junto com a lista e o resumo, e os cartões refazem a consulta. Sem período, a chave leva nulos.
 */
export function chaveCustoResultadoFrota(periodo?: PeriodoCustoResultado): QueryKey {
  return [CHAVE_MANUTENCOES, CHAVE_CUSTO_RESULTADO_FROTA, { de: periodo?.de ?? null, ate: periodo?.ate ?? null }];
}
