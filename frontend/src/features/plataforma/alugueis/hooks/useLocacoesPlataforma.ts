import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { listarLocacoesPlataforma } from '@/api/plataformaCompras';
import type { ErroApi } from '@/types/api';
import type { FiltroLocacoes, LinhaLocacao, PaginaCompras } from '@/types/plataformaCompras';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';

/** Família da lista de locações da área de compras. */
export const CHAVE_LOCACOES_PLATAFORMA = 'plataformaAlugueisLocacoes';

/** Lista de locações de todas as locadoras, com o filtro do endereço. A página anterior fica até a nova chegar. */
export function useLocacoesPlataforma(filtro: FiltroLocacoes): UseQueryResult<PaginaCompras<LinhaLocacao>, ErroApi | Error> {
  return useQuery<PaginaCompras<LinhaLocacao>, ErroApi | Error>({
    queryKey: [CHAVE_LOCACOES_PLATAFORMA, filtro],
    queryFn: () => listarLocacoesPlataforma(filtro),
    placeholderData: keepPreviousData,
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
