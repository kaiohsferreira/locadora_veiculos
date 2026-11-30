import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
  type UseMutationOptions,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { alterarStatusSinistro, buscarHistoricoSinistro, buscarSinistro, sincronizarSinistro } from '@/api/sinistros';
import type { ErroApi } from '@/types/api';
import type { AlteracaoStatusSinistroRequisicao, RegistroHistoricoSinistro, Sinistro } from '@/types/sinistros';

/** Raiz das consultas de um sinistro: mudar o status ou sincronizar atualiza o detalhe e a linha do tempo. */
export function chaveFamiliaSinistro(idSinistro: number | null): QueryKey {
  return ['sinistros', idSinistro];
}

/** Raiz das consultas da lista de sinistros: mudar o status também muda a linha da lista. */
export function chaveListaSinistros(): QueryKey {
  return ['sinistros', 'lista'];
}

/** Sinistro pelo id. Sem id, a consulta não roda. */
export function useSinistro(idSinistro: number | null): UseQueryResult<Sinistro, ErroApi | Error> {
  return useQuery<Sinistro, ErroApi | Error>({
    queryKey: [...chaveFamiliaSinistro(idSinistro), 'detalhe'],
    queryFn: () => buscarSinistro(idSinistro as number),
    enabled: idSinistro !== null,
  });
}

/** Linha do tempo do sinistro. Sem id, a consulta não roda. */
export function useHistoricoSinistro(idSinistro: number | null): UseQueryResult<RegistroHistoricoSinistro[], ErroApi | Error> {
  return useQuery<RegistroHistoricoSinistro[], ErroApi | Error>({
    queryKey: [...chaveFamiliaSinistro(idSinistro), 'historico'],
    queryFn: () => buscarHistoricoSinistro(idSinistro as number),
    enabled: idSinistro !== null,
  });
}

/** Refaz o detalhe, a linha do tempo e a lista do sinistro. A promessa só resolve quando as três consultas chegam. */
function invalidarSinistro(queryClient: QueryClient, idSinistro: number): Promise<unknown> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: chaveFamiliaSinistro(idSinistro) }),
    queryClient.invalidateQueries({ queryKey: chaveListaSinistros() }),
  ]);
}

/**
 * Opções da mudança de status (PATCH). No sucesso, espera a atualização do detalhe, da linha do tempo e da lista (a tela não
 * mostra dado velho). No erro (inclusive 409), dispara a atualização SEM esperar: o erro aparece na hora, e a tela se
 * atualiza logo depois, mesmo que a rede esteja lenta.
 */
export function opcoesAlterarStatusSinistro(
  queryClient: QueryClient,
  idSinistro: number,
): UseMutationOptions<Sinistro, ErroApi | Error, AlteracaoStatusSinistroRequisicao> {
  return {
    mutationFn: (requisicao) => alterarStatusSinistro(idSinistro, requisicao),
    onSuccess: () => invalidarSinistro(queryClient, idSinistro),
    onError: () => {
      void invalidarSinistro(queryClient, idSinistro);
    },
  };
}

/** Muda o status. Ver `opcoesAlterarStatusSinistro`. */
export function useAlterarStatusSinistro(idSinistro: number): UseMutationResult<Sinistro, ErroApi | Error, AlteracaoStatusSinistroRequisicao> {
  const queryClient = useQueryClient();
  return useMutation(opcoesAlterarStatusSinistro(queryClient, idSinistro));
}

/** Atualiza com a seguradora (POST). Ao dar certo, atualiza o detalhe e a linha do tempo. */
export function useSincronizarSinistro(idSinistro: number): UseMutationResult<Sinistro, ErroApi | Error, void> {
  const queryClient = useQueryClient();
  return useMutation<Sinistro, ErroApi | Error, void>({
    mutationFn: () => sincronizarSinistro(idSinistro),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: chaveFamiliaSinistro(idSinistro) }),
        queryClient.invalidateQueries({ queryKey: chaveListaSinistros() }),
      ]),
  });
}
