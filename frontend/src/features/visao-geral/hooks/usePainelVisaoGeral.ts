import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarVisaoGeral } from '@/api/painel';
import type { ErroApi } from '@/types/api';
import type { PeriodoVisaoGeral, RespostaVisaoGeral } from '@/types/painel';
import { CHAVE_VISAO_GERAL } from '../chaveVisaoGeral';

/**
 * Indicadores da visão geral para um período. Ao trocar de período, mantém os números anteriores na tela até chegar o
 * novo (a página não volta a carregar inteira). Erros 4xx não são repetidos automaticamente (regra do QueryClient).
 * `idLocadora`: só a equipe da plataforma passa (nulo = "Todas", número = a locadora escolhida). Sem ele, a chave e a
 * chamada ficam como antes.
 */
export function usePainelVisaoGeral(
  periodo: PeriodoVisaoGeral,
  idLocadora?: number | null,
): UseQueryResult<RespostaVisaoGeral, ErroApi | Error> {
  return useQuery<RespostaVisaoGeral, ErroApi | Error>({
    queryKey: idLocadora === undefined ? [CHAVE_VISAO_GERAL, periodo] : [CHAVE_VISAO_GERAL, periodo, { idLocadora }],
    queryFn: () => buscarVisaoGeral(periodo, idLocadora),
    placeholderData: keepPreviousData,
  });
}
