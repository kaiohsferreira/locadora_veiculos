/**
 * Leitura da CNH (contrato cliente-documento v2): POST /api/clientes/leitura-cnh, multipart com o campo `arquivo`. Rota
 * pública (o visitante ainda não tem conta quando escolhe a imagem). Não grava nada. O `sinal` cancela a requisição (troca
 * de imagem ou saída da tela). As telas usam esta função pelo hook do TanStack Query, nunca direto.
 */
import { api } from './client';
import type { RespostaLeituraCnh } from '@/types/leituraCnh';

export const CAMINHO_LEITURA_CNH = '/api/clientes/leitura-cnh';
export const CAMPO_ARQUIVO_LEITURA_CNH = 'arquivo';

/**
 * Envia a imagem da CNH e devolve o que foi lido (200). Erros chegam como ErroApi (400, 429, 502). Não define cabeçalho de
 * tipo de conteúdo: o navegador monta o multipart com o limite.
 */
export async function lerCnh(arquivo: File, sinal?: AbortSignal): Promise<RespostaLeituraCnh> {
  const formulario = new FormData();
  formulario.append(CAMPO_ARQUIVO_LEITURA_CNH, arquivo, arquivo.name);
  const resposta = await api.post<RespostaLeituraCnh>(CAMINHO_LEITURA_CNH, formulario, { signal: sinal });
  return resposta.data;
}
