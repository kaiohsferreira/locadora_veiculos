import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { buscarMultasLocacao, consultarMultasLocacao, TAMANHO_PAGINA_MULTAS } from '@/api/multasLocacao';
import { chaveMultasLocacao } from './chavesMultasLocacao';

export function useMultasLocacao(id: number, pagina: number, podeConsultar: boolean) {
  const cliente = useQueryClient();
  const emCurso = useRef(false);
  const historico = useQuery({
    queryKey: [...chaveMultasLocacao(id), pagina],
    queryFn: ({ signal }) => buscarMultasLocacao(id, pagina, TAMANHO_PAGINA_MULTAS, signal),
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const consulta = useMutation({
    mutationFn: () => consultarMultasLocacao(id),
    retry: false,
    gcTime: 0,
    // Até uma resposta perdida pode ter persistido o lote. Recupera somente o histórico.
    onSettled: async () => {
      await cliente.cancelQueries({ queryKey: chaveMultasLocacao(id) });
      await cliente.invalidateQueries({ queryKey: chaveMultasLocacao(id) });
    },
  });

  async function consultar(): Promise<void> {
    // Trava síncrona também bloqueia dois cliques antes do próximo render.
    if (!podeConsultar || emCurso.current) return;
    emCurso.current = true;
    try { await consulta.mutateAsync(); }
    catch { /* O erro da mutation é exibido no próprio bloco. */ }
    finally { emCurso.current = false; }
  }

  return { historico, consulta, consultar };
}
