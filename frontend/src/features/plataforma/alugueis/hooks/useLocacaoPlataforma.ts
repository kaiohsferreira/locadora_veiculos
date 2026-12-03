import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarLocacaoPlataforma } from '@/api/plataformaCompras';
import type { ErroApi } from '@/types/api';
import type { DetalheLocacao } from '@/types/plataformaCompras';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';

/** Família do detalhe de uma locação. */
export const CHAVE_LOCACAO_PLATAFORMA = 'plataformaAlugueisLocacao';

/** Opções da consulta do detalhe da locação. Sem nova tentativa (cada chamada gasta cota). */
export function opcoesDetalheLocacao(idLocacao: number) {
  return {
    queryKey: [CHAVE_LOCACAO_PLATAFORMA, idLocacao],
    queryFn: () => buscarLocacaoPlataforma(idLocacao),
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  } as const;
}

/** Detalhe da locação da gaveta. Sem id (gaveta fechada) não há consulta. */
export function useLocacaoPlataforma(idLocacao: number | null): UseQueryResult<DetalheLocacao, ErroApi | Error> {
  return useQuery<DetalheLocacao, ErroApi | Error>({
    ...opcoesDetalheLocacao(idLocacao ?? 0),
    enabled: idLocacao !== null,
  });
}
