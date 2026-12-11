import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { contarSinistrosEmAberto, listarSinistros } from '@/api/sinistros';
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

/**
 * Quantos sinistros seguem em aberto (status ABERTO), para a frase do resumo da gestão de seguros. Usa o `total` de uma
 * consulta de uma linha, com a mesma locadora da lista (a da equipe da plataforma, ou a da própria locadora). Fica na raiz
 * da lista de sinistros, então a mudança de status e a sincronização também a atualizam.
 */
export function useSinistrosEmAberto(idLocadora?: number | null): UseQueryResult<number | null, ErroApi | Error> {
  const chave = idLocadora === undefined ? [...chaveListaSinistros(), 'em-aberto'] : [...chaveListaSinistros(), 'em-aberto', idLocadora];
  return useQuery<number | null, ErroApi | Error>({
    queryKey: chave,
    queryFn: () => contarSinistrosEmAberto(idLocadora),
  });
}
