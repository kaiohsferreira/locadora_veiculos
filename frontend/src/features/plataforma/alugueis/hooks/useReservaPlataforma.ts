import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarReservaPlataforma } from '@/api/plataformaCompras';
import type { ErroApi } from '@/types/api';
import type { DetalheReserva } from '@/types/plataformaCompras';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';

/** Família do detalhe de uma reserva (a gaveta e a busca pelo código usam a mesma chave). */
export const CHAVE_RESERVA_PLATAFORMA = 'plataformaAlugueisReserva';

/** Opções da consulta do detalhe, em função pura (a busca pelo código usa as mesmas opções). Sem nova tentativa. */
export function opcoesDetalheReserva(idReserva: number) {
  return {
    queryKey: [CHAVE_RESERVA_PLATAFORMA, idReserva],
    queryFn: () => buscarReservaPlataforma(idReserva),
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  } as const;
}

/** Detalhe da reserva da gaveta. Sem id (gaveta fechada) não há consulta. */
export function useReservaPlataforma(idReserva: number | null): UseQueryResult<DetalheReserva, ErroApi | Error> {
  return useQuery<DetalheReserva, ErroApi | Error>({
    ...opcoesDetalheReserva(idReserva ?? 0),
    enabled: idReserva !== null,
  });
}
