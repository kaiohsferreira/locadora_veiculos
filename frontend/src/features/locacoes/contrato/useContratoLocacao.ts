import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assinarContratoLocacao, buscarContratoLocacao } from '@/api/contratoLocacao';
import { obterToken } from '@/lib/sessao';
import { ErroApi } from '@/types/api';
import type { AssinarContratoLocacao, ContratoLocacao } from '@/types/contratoLocacao';

export const chaveContratoLocacao = (id: number | null) => ['contrato-locacao', id] as const;

/** Documento do contrato da locação (sem efeito colateral no servidor). */
export function useContratoLocacao(id: number | null) {
  return useQuery({
    queryKey: chaveContratoLocacao(id),
    queryFn: ({ signal }) => buscarContratoLocacao(id as number, signal),
    enabled: id !== null,
    retry: false,
    // Sem nova leitura ao voltar o foco para a janela: ela descartaria o traço da assinatura em andamento.
    refetchOnWindowFocus: false,
  });
}

/**
 * Coleta a assinatura. Com sucesso, a resposta (201) já traz o contrato assinado e entra no cache sem nova leitura.
 * Com 409, descarta a minuta recusada antes de reler. Uma falha de leitura não pode reexibir seu rascunho de assinatura.
 */
export function useAssinarContratoLocacao(id: number) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (dados: AssinarContratoLocacao) => assinarContratoLocacao(id, dados),
    retry: false,
    onMutate: () => ({ token: obterToken() }),
    onSuccess: async (contrato, _dados, contexto) => {
      if (!contexto || contexto.token !== obterToken()) return;
      await cliente.cancelQueries({ queryKey: chaveContratoLocacao(id) });
      if (contexto.token !== obterToken()) return;
      cliente.setQueryData<ContratoLocacao>(chaveContratoLocacao(id), contrato);
    },
    onError: async (erro: unknown, _dados, contexto) => {
      if (!contexto || contexto.token !== obterToken()) return;
      if (erro instanceof ErroApi && erro.status === 409) {
        await cliente.resetQueries({ queryKey: chaveContratoLocacao(id), exact: true });
      }
    },
  });
}
