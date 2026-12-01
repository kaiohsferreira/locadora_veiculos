import { useMutation } from '@tanstack/react-query';
import { lerCnh } from '@/api/leituraCnh';
import type { RespostaLeituraCnh } from '@/types/leituraCnh';

/** Variáveis da leitura: a imagem e o sinal que cancela a requisição (troca de imagem ou saída da tela). */
export interface VariaveisLerCnh {
  arquivo: File;
  sinal?: AbortSignal;
}

/**
 * Leitura da imagem da CNH na hora em que a pessoa escolhe o arquivo. Sem nova tentativa automática: uma falha vira aviso
 * na tela e a pessoa digita à mão.
 */
export function useLerCnh() {
  return useMutation<RespostaLeituraCnh, Error, VariaveisLerCnh>({
    mutationFn: ({ arquivo, sinal }) => lerCnh(arquivo, sinal),
    retry: false,
  });
}
