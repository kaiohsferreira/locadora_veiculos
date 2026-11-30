import { api } from './client';
import type { PaginaMultasLocacao, ResultadoConsultaMultasLocacao } from '@/types/multasLocacao';

export const TAMANHO_PAGINA_MULTAS = 20;
export const TAMANHO_MAXIMO_PAGINA_MULTAS = 100;

export async function buscarMultasLocacao(id: number, pagina = 1, tamanhoPagina = TAMANHO_PAGINA_MULTAS, signal?: AbortSignal): Promise<PaginaMultasLocacao> {
  return (await api.get<PaginaMultasLocacao>(`/api/locacoes/${id}/multas`, {
    params: { pagina, tamanhoPagina: Math.max(1, Math.min(TAMANHO_MAXIMO_PAGINA_MULTAS, tamanhoPagina)) },
    signal,
    headers: { 'Cache-Control': 'no-store' },
  })).data;
}

/** Consulta explícita: placa e período nunca fazem parte do payload. */
export async function consultarMultasLocacao(id: number): Promise<ResultadoConsultaMultasLocacao> {
  return (await api.post<ResultadoConsultaMultasLocacao>(`/api/locacoes/${id}/multas/consulta`, {}, {
    headers: { 'Cache-Control': 'no-store' },
  })).data;
}
