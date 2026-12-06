import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { listarOpcoesLocadorasConsulta } from '@/api/consultaPlataforma';
import type { ErroApi } from '@/types/api';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';

/** Chave da lista de opções do filtro "Locadora" das telas padrão. */
export const CHAVE_OPCOES_LOCADORAS_CONSULTA = 'consultaPlataformaLocadorasOpcoes';

/**
 * Tempo em que a lista de opções é tida como atual (ms). Curto, e sem nova busca ao voltar à janela: cada consulta gasta
 * cota de leitura do operador.
 */
export const TEMPO_ATUAL_OPCOES_CONSULTA_MS = 60_000;

/** Opções da consulta do filtro. Só liga quando a equipe está ativa: para os demais não há chamada. */
export function opcoesConsultaOpcoesLocadoras(ativo: boolean) {
  return {
    queryKey: [CHAVE_OPCOES_LOCADORAS_CONSULTA],
    queryFn: ({ signal }: { signal: AbortSignal }) => listarOpcoesLocadorasConsulta(signal),
    enabled: ativo,
    staleTime: TEMPO_ATUAL_OPCOES_CONSULTA_MS,
    refetchOnWindowFocus: false,
    retry: false,
  } as const;
}

/** Estado das opções que o filtro usa (dados, erro e carregamento). */
export type EstadoOpcoesLocadoras = Pick<
  UseQueryResult<RespostaOpcoesLocadorasConsulta, ErroApi | Error>,
  'data' | 'isError' | 'error'
>;

/** Opções do filtro "Locadora". Um erro aqui não derruba a lista: a consulta mostra o erro no próprio filtro. */
export function useOpcoesLocadoras(ativo: boolean): UseQueryResult<RespostaOpcoesLocadorasConsulta, ErroApi | Error> {
  return useQuery<RespostaOpcoesLocadorasConsulta, ErroApi | Error>(opcoesConsultaOpcoesLocadoras(ativo));
}
