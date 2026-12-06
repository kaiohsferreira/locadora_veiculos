/**
 * Chamada do resultado da frota (contrato custo-resultado-frota v1: GET /api/painel/custo-resultado-frota). A tela usa a
 * função pelo hook do TanStack Query, nunca direto. Sem período na chamada, o servidor usa o padrão (dia 1 até hoje).
 */
import { api } from './client';
import type { PeriodoCustoResultado, ReturnCustoResultadoFrotaVO } from '@/types/custoResultadoFrota';

const CAMINHO_CUSTO_RESULTADO_FROTA = '/api/painel/custo-resultado-frota';

/** Parâmetros da query. Sem período, não há parâmetro nenhum. */
export type ParametrosCustoResultadoFrota = Record<string, string>;

/**
 * Monta a query: de e ate só quando há período escolhido; idLocadora (equipe da plataforma) só quando é um número.
 * Sem período e sem locadora, não há parâmetro nenhum.
 */
export function montarParametrosCustoResultadoFrota(
  periodo: PeriodoCustoResultado | undefined,
  idLocadora?: number,
): ParametrosCustoResultadoFrota | undefined {
  if (periodo === undefined && idLocadora === undefined) return undefined;
  const parametros: ParametrosCustoResultadoFrota = {};
  if (periodo !== undefined) {
    parametros.de = periodo.de;
    parametros.ate = periodo.ate;
  }
  if (idLocadora !== undefined) parametros.idLocadora = String(idLocadora);
  return parametros;
}

/** Custo, resultado e frota do período (200 ReturnCustoResultadoFrotaVO). Erros chegam como ErroApi e propagam. */
export async function buscarCustoResultadoFrota(
  periodo?: PeriodoCustoResultado,
  idLocadora?: number,
): Promise<ReturnCustoResultadoFrotaVO> {
  const resposta = await api.get<ReturnCustoResultadoFrotaVO>(CAMINHO_CUSTO_RESULTADO_FROTA, {
    params: montarParametrosCustoResultadoFrota(periodo, idLocadora),
  });
  return resposta.data;
}
