/**
 * Chamada da consulta da equipe da plataforma: a lista de locadoras do filtro (contrato plataforma-locadoras v3).
 * O servidor responde 403 para quem não é da equipe. As telas usam esta função pelo hook do TanStack Query, nunca direto.
 */
import { api } from './client';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';

export const CAMINHO_OPCOES_LOCADORAS_CONSULTA = '/api/plataforma/locadoras/opcoes';

/** Opções do filtro "Locadora" (200, sem parâmetros). */
export async function listarOpcoesLocadorasConsulta(signal?: AbortSignal): Promise<RespostaOpcoesLocadorasConsulta> {
  const resposta = await api.get<RespostaOpcoesLocadorasConsulta>(CAMINHO_OPCOES_LOCADORAS_CONSULTA, { signal });
  return resposta.data;
}
