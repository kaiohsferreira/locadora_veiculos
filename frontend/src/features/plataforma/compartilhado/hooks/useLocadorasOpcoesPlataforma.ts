import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarOpcoesLocadorasPlataforma } from '@/api/plataformaCompras';
import type { ErroApi } from '@/types/api';
import type { OpcoesLocadorasCompras } from '@/types/plataformaCompras';

/** Chave da lista de opções do filtro "Locadora" (uma só para as telas de aluguéis e vendas). */
export const CHAVE_OPCOES_LOCADORAS_COMPRAS = 'plataformaComprasLocadorasOpcoes';

/**
 * Tempo em que a lista de opções é tida como atual (ms). Curto, e sem nova busca ao voltar à janela: cada consulta gasta
 * cota de leitura do operador.
 */
export const TEMPO_ATUAL_OPCOES_LOCADORAS_MS = 60_000;

/** Opções da consulta do filtro "Locadora", em função pura (testável sem DOM). */
export function opcoesConsultaLocadorasCompras() {
  return {
    queryKey: [CHAVE_OPCOES_LOCADORAS_COMPRAS],
    queryFn: () => buscarOpcoesLocadorasPlataforma(),
    staleTime: TEMPO_ATUAL_OPCOES_LOCADORAS_MS,
    refetchOnWindowFocus: false,
    retry: false,
  } as const;
}

/**
 * Opções do filtro "Locadora". Um erro aqui não derruba a lista: a tela mostra o erro do próprio filtro.
 */
export function useLocadorasOpcoesPlataforma(): UseQueryResult<OpcoesLocadorasCompras, ErroApi | Error> {
  return useQuery<OpcoesLocadorasCompras, ErroApi | Error>(opcoesConsultaLocadorasCompras());
}
