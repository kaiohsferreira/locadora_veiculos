/**
 * Chamada do resultado da frota (contrato custo-resultado-frota v1: GET /api/painel/custo-resultado-frota). A tela usa a
 * função pelo hook do TanStack Query, nunca direto. Sem período na chamada, o servidor usa o padrão (dia 1 até hoje).
 */
import { api } from './client';
import type { PeriodoCustoResultado, ReturnCustoResultadoFrotaVO } from '@/types/custoResultadoFrota';

const CAMINHO_CUSTO_RESULTADO_FROTA = '/api/painel/custo-resultado-frota';

/** Parâmetros da query. Sem período, não há parâmetro nenhum. */
export type ParametrosCustoResultadoFrota = Record<string, string>;

/** Monta a query: de e ate só quando há período escolhido. */
export function montarParametrosCustoResultadoFrota(
  periodo: PeriodoCustoResultado | undefined,
): ParametrosCustoResultadoFrota | undefined {
  if (periodo === undefined) return undefined;
  return { de: periodo.de, ate: periodo.ate };
}

/** Custo, resultado e frota do período (200 ReturnCustoResultadoFrotaVO). Erros chegam como ErroApi e propagam. */
export async function buscarCustoResultadoFrota(periodo?: PeriodoCustoResultado): Promise<ReturnCustoResultadoFrotaVO> {
  const resposta = await api.get<ReturnCustoResultadoFrotaVO>(CAMINHO_CUSTO_RESULTADO_FROTA, {
    params: montarParametrosCustoResultadoFrota(periodo),
  });
  return resposta.data;
}
