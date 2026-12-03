import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarPropostaPlataforma, listarPropostasPlataforma } from '@/api/plataformaCompras';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';
import type { ErroApi } from '@/types/api';
import type { DetalheProposta, FiltroPropostas, LinhaProposta, PaginaCompras } from '@/types/plataformaCompras';

/** Família da lista de propostas de compra da área de compras. */
export const CHAVE_PROPOSTAS_PLATAFORMA = 'plataformaVendasPropostas';
/** Família do detalhe de uma proposta (a gaveta e o número usam a mesma). */
export const CHAVE_PROPOSTA_PLATAFORMA = 'plataformaVendasProposta';

/** Lista de propostas de todas as locadoras, com o filtro do endereço. */
export function usePropostasPlataforma(
  filtro: FiltroPropostas,
): UseQueryResult<PaginaCompras<LinhaProposta>, ErroApi | Error> {
  return useQuery<PaginaCompras<LinhaProposta>, ErroApi | Error>({
    queryKey: [CHAVE_PROPOSTAS_PLATAFORMA, filtro],
    queryFn: () => listarPropostasPlataforma(filtro),
    placeholderData: keepPreviousData,
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

/** Opções da consulta do detalhe da proposta, em função pura (a gaveta e o abrir pelo número usam as mesmas). */
export function opcoesDetalheProposta(idProposta: number) {
  return {
    queryKey: [CHAVE_PROPOSTA_PLATAFORMA, idProposta],
    queryFn: () => buscarPropostaPlataforma(idProposta),
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  } as const;
}

/** Detalhe da proposta da gaveta. Sem id (gaveta fechada) não há consulta. */
export function usePropostaPlataforma(idProposta: number | null): UseQueryResult<DetalheProposta, ErroApi | Error> {
  return useQuery<DetalheProposta, ErroApi | Error>({
    ...opcoesDetalheProposta(idProposta ?? 0),
    enabled: idProposta !== null,
  });
}
