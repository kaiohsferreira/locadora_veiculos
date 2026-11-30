import { useMutation, useQueryClient } from '@tanstack/react-query';
import { criarReserva } from '@/api/reservas';
import { CHAVE_RESERVAS } from '@/features/area-cliente/hooks/useMinhasReservas';
import { chaveFamiliaVeiculos } from '@/features/frota/hooks/chavesVeiculos';
import { ErroApi } from '@/types/api';

export function ehResultadoIncertoDaReserva(erro: unknown): boolean {
  return erro instanceof ErroApi && (erro.status === 0 || erro.status >= 500);
}

export function useCriarReserva() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: criarReserva,
    retry: false,
    // Um POST sem conexão deve falhar na hora, sem ficar na fila para envio ao reconectar.
    networkMode: 'always',
    onError: (erro) => {
      if (ehResultadoIncertoDaReserva(erro)) {
        // A reserva pode ter sido gravada antes de a resposta falhar.
        void queryClient.invalidateQueries({ queryKey: [CHAVE_RESERVAS] }).catch(() => undefined);
      }
    },
    onSuccess: () => {
      // A atualização das listas é independente do resultado da criação.
      void Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: chaveFamiliaVeiculos() }),
        queryClient.invalidateQueries({ queryKey: [CHAVE_RESERVAS] }),
      ]);
    },
  });
}
