/**
 * Chamadas do sinistro (P9-BE-02 e P9-BE-03, /api/sinistros, só funcionário). As telas usam estas funções pelos hooks do
 * TanStack Query, nunca direto. Erros chegam como ErroApi (400, 404, 409, 502 da seguradora).
 */
import { api } from './client';
import type { AlteracaoStatusSinistroRequisicao, RegistroHistoricoSinistro, Sinistro } from '@/types/sinistros';

const CAMINHO_SINISTROS = '/api/sinistros';

/** Um sinistro pelo id (200; 404 quando não existe na locadora). */
export async function buscarSinistro(idSinistro: number): Promise<Sinistro> {
  const resposta = await api.get<Sinistro>(`${CAMINHO_SINISTROS}/${idSinistro}`);
  return resposta.data;
}

/** Linha do tempo do sinistro (200). Resposta sem lista vira lista vazia. */
export async function buscarHistoricoSinistro(idSinistro: number): Promise<RegistroHistoricoSinistro[]> {
  const resposta = await api.get<RegistroHistoricoSinistro[]>(`${CAMINHO_SINISTROS}/${idSinistro}/historico`);
  return Array.isArray(resposta.data) ? resposta.data : [];
}

/** Muda o status pelos caminhos permitidos (200; 409 fora deles ou mudado por outra pessoa ao mesmo tempo). */
export async function alterarStatusSinistro(idSinistro: number, requisicao: AlteracaoStatusSinistroRequisicao): Promise<Sinistro> {
  const resposta = await api.patch<Sinistro>(`${CAMINHO_SINISTROS}/${idSinistro}/status`, requisicao);
  return resposta.data;
}

/** Atualiza com a seguradora (200; 409 sem apólice; 502 seguradora fora do ar). */
export async function sincronizarSinistro(idSinistro: number): Promise<Sinistro> {
  const resposta = await api.post<Sinistro>(`${CAMINHO_SINISTROS}/${idSinistro}/sincronizacao`);
  return resposta.data;
}
