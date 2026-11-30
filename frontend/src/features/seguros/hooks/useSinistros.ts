import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { listarSinistros } from '@/api/sinistros';
import type { ErroApi } from '@/types/api';
import type { FiltroSinistros, RespostaSinistros } from '@/types/sinistros';
import { chaveListaSinistros } from './useSinistro';

/** Página da lista de sinistros da locadora. A página anterior continua na tela até a nova chegar. */
export function useSinistros(filtro: FiltroSinistros): UseQueryResult<RespostaSinistros, ErroApi | Error> {
  return useQuery<RespostaSinistros, ErroApi | Error>({
    queryKey: [...chaveListaSinistros(), filtro],
    queryFn: () => listarSinistros(filtro),
    placeholderData: keepPreviousData,
  });
}
