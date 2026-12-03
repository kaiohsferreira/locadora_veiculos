import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarVisaoGeralPlataforma } from '@/api/plataformaCompras';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';
import type { ErroApi } from '@/types/api';
import type { FiltroVisaoGeral, VisaoGeralCompras } from '@/types/plataformaCompras';

/** Família da visão da plataforma (uma chamada por abertura da tela). */
export const CHAVE_VISAO_GERAL_PLATAFORMA = 'plataformaVisaoGeral';

/** Visão geral com o período do endereço (ou sem período: o servidor decide). Sem nova busca ao voltar à janela. */
export function useVisaoGeralPlataforma(filtro: FiltroVisaoGeral): UseQueryResult<VisaoGeralCompras, ErroApi | Error> {
  return useQuery<VisaoGeralCompras, ErroApi | Error>({
    queryKey: [CHAVE_VISAO_GERAL_PLATAFORMA, filtro],
    queryFn: () => buscarVisaoGeralPlataforma(filtro),
    placeholderData: keepPreviousData,
    staleTime: TEMPO_ATUAL_LISTAGEM_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
