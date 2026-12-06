import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarCustoResultadoFrota } from '@/api/custoResultadoFrota';
import type { ErroApi } from '@/types/api';
import type { PeriodoCustoResultado, ReturnCustoResultadoFrotaVO } from '@/types/custoResultadoFrota';
import { chaveCustoResultadoFrota } from '@/features/manutencao/hooks/chavesCustoResultado';

/**
 * Resultado da frota do período (ou do padrão, sem período). Trocar de período não mantém os números do período anterior
 * na tela: a consulta nova começa vazia e aparece o esqueleto. Uma falha numa nova tentativa do mesmo período mantém os
 * dados que já estavam (o React Query não apaga o dado em erro).
 */
export function useCustoResultadoFrota(
  periodo?: PeriodoCustoResultado,
  idLocadora?: number | null,
): UseQueryResult<ReturnCustoResultadoFrotaVO, ErroApi | Error> {
  return useQuery<ReturnCustoResultadoFrotaVO, ErroApi | Error>({
    queryKey: chaveCustoResultadoFrota(periodo, idLocadora),
    queryFn: () => buscarCustoResultadoFrota(periodo, idLocadora ?? undefined),
  });
}
