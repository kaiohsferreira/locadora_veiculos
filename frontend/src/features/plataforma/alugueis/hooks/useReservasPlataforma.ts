import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { listarReservasPlataforma } from '@/api/plataformaCompras';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';
import type { ErroApi } from '@/types/api';
import type { FiltroReservas, LinhaReserva, PaginaCompras } from '@/types/plataformaCompras';

/** Família da lista de reservas da área de compras. */
export const CHAVE_RESERVAS_PLATAFORMA = 'plataformaAlugueisReservas';


/** Lista de reservas de todas as locadoras, com o filtro do endereço. A página anterior fica até a nova chegar. */
export function useReservasPlataforma(filtro: FiltroReservas): UseQueryResult<PaginaCompras<LinhaReserva>, ErroApi | Error> {
  return useQuery<PaginaCompras<LinhaReserva>, ErroApi | Error>({
    queryKey: [CHAVE_RESERVAS_PLATAFORMA, filtro],
    queryFn: () => listarReservasPlataforma(filtro),
    placeholderData: keepPreviousData,
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
