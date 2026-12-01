import type { QueryKey } from '@tanstack/react-query';
import { CHAVE_MANUTENCOES } from '@/features/manutencao/hooks/chavesManutencao';
import type { PeriodoCustoResultado } from '@/types/custoResultadoFrota';

/** Nome da consulta do resultado da frota, dentro da família de manutenção. */
export const CHAVE_CUSTO_RESULTADO_FROTA = 'custo-resultado';

/**
 * Chave do resultado do período. Fica dentro da família CHAVE_MANUTENCOES: abrir ou encerrar uma ordem invalida esta
 * chave junto com a lista e o resumo, e os cartões refazem a consulta. Sem período, a chave leva nulos.
 */
export function chaveCustoResultadoFrota(periodo?: PeriodoCustoResultado): QueryKey {
  return [CHAVE_MANUTENCOES, CHAVE_CUSTO_RESULTADO_FROTA, { de: periodo?.de ?? null, ate: periodo?.ate ?? null }];
}
