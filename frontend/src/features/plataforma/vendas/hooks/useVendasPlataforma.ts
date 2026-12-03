import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarVendaPlataforma, listarVendasPlataforma } from '@/api/plataformaCompras';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';
import type { ErroApi } from '@/types/api';
import type { DetalheVenda, FiltroVendas, LinhaVenda, PaginaCompras } from '@/types/plataformaCompras';

/** Família da lista de vendas da área de compras (a gaveta e o número usam a família do detalhe). */
export const CHAVE_VENDAS_PLATAFORMA = 'plataformaVendasSeminovos';
export const CHAVE_VENDA_PLATAFORMA = 'plataformaVendasSeminovo';

/** Lista de vendas de todas as locadoras, com o filtro do endereço. A página anterior fica até a nova chegar. */
export function useVendasPlataforma(filtro: FiltroVendas): UseQueryResult<PaginaCompras<LinhaVenda>, ErroApi | Error> {
  return useQuery<PaginaCompras<LinhaVenda>, ErroApi | Error>({
    queryKey: [CHAVE_VENDAS_PLATAFORMA, filtro],
    queryFn: () => listarVendasPlataforma(filtro),
    placeholderData: keepPreviousData,
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

/** Opções da consulta do detalhe da venda, em função pura (a gaveta e o abrir pelo número usam as mesmas). */
export function opcoesDetalheVenda(idVenda: number) {
  return {
    queryKey: [CHAVE_VENDA_PLATAFORMA, idVenda],
    queryFn: () => buscarVendaPlataforma(idVenda),
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  } as const;
}

/** Detalhe da venda da gaveta. Sem id (gaveta fechada) não há consulta. */
export function useVendaPlataforma(idVenda: number | null): UseQueryResult<DetalheVenda, ErroApi | Error> {
  return useQuery<DetalheVenda, ErroApi | Error>({
    ...opcoesDetalheVenda(idVenda ?? 0),
    enabled: idVenda !== null,
  });
}
