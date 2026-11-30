import { useMutation, useQuery, useQueryClient, type QueryKey, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
import { alterarStatusSinistro, buscarHistoricoSinistro, buscarSinistro, sincronizarSinistro } from '@/api/sinistros';
import type { ErroApi } from '@/types/api';
import type { AlteracaoStatusSinistroRequisicao, RegistroHistoricoSinistro, Sinistro } from '@/types/sinistros';

/** Raiz das consultas de um sinistro: mudar o status ou sincronizar atualiza o detalhe e a linha do tempo. */
export function chaveFamiliaSinistro(idSinistro: number | null): QueryKey {
  return ['sinistros', idSinistro];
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

/** Muda o status (PATCH). Ao dar certo, atualiza o detalhe e a linha do tempo. */
export function useAlterarStatusSinistro(idSinistro: number): UseMutationResult<Sinistro, ErroApi | Error, AlteracaoStatusSinistroRequisicao> {
  const queryClient = useQueryClient();
  return useMutation<Sinistro, ErroApi | Error, AlteracaoStatusSinistroRequisicao>({
    mutationFn: (requisicao) => alterarStatusSinistro(idSinistro, requisicao),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveFamiliaSinistro(idSinistro) }),
  });
}

/** Atualiza com a seguradora (POST). Ao dar certo, atualiza o detalhe e a linha do tempo. */
export function useSincronizarSinistro(idSinistro: number): UseMutationResult<Sinistro, ErroApi | Error, void> {
  const queryClient = useQueryClient();
  return useMutation<Sinistro, ErroApi | Error, void>({
    mutationFn: () => sincronizarSinistro(idSinistro),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveFamiliaSinistro(idSinistro) }),
  });
}
