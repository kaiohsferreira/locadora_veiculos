import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { listarSinistros } from '@/api/sinistros';
import type { ErroApi } from '@/types/api';
import type { FiltroSinistros, RespostaSinistros } from '@/types/sinistros';
import { chaveListaSinistros } from './useSinistro';

/** Uma linha basta para saber o total de sinistros em aberto. */
const TAMANHO_CONSULTA_CONTAGEM = 1;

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
export function useSinistrosEmAberto(idLocadora?: number | null): UseQueryResult<RespostaSinistros, ErroApi | Error> {
  const chave = idLocadora === undefined ? [...chaveListaSinistros(), 'em-aberto'] : [...chaveListaSinistros(), 'em-aberto', idLocadora];
  return useQuery<RespostaSinistros, ErroApi | Error>({
    queryKey: chave,
    queryFn: () =>
      listarSinistros({ pagina: 1, tamanhoPagina: TAMANHO_CONSULTA_CONTAGEM, status: 'ABERTO', idLocadora }),
  });
}
