import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
  type UseMutationOptions,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { alterarDocumentacaoVenda, buscarResumoNegociacoes, efetivarVenda, listarNegociacoes } from '@/api/gestaoVendas';
import type { ErroApi } from '@/types/api';
import type {
  EfetivacaoVendaRequisicao,
  FiltroNegociacoes,
  ResumoNegociacoes,
  RespostaNegociacoes,
  StatusDocumentacaoVenda,
  Venda,
} from '@/types/gestaoVendas';
import { CHAVE_VENDAS } from './chavesVendas';

/** Raiz da gestão de vendas: efetivar e avançar a documentação invalidam a lista e os cartões. */
export function chaveFamiliaGestaoVendas(): QueryKey {
  return [CHAVE_VENDAS, 'gestao'];
}

/** Página de negociações com os filtros. */
export function chaveNegociacoes(filtro: FiltroNegociacoes): QueryKey {
  return [CHAVE_VENDAS, 'gestao', 'negociacoes', filtro];
}

/** Totais dos cartões. */
export function chaveResumoNegociacoes(): QueryKey {
  return [CHAVE_VENDAS, 'gestao', 'resumo'];
}

/** Página de negociações. A página anterior continua na tela até a nova chegar. */
export function useNegociacoes(filtro: FiltroNegociacoes): UseQueryResult<RespostaNegociacoes, ErroApi | Error> {
  return useQuery<RespostaNegociacoes, ErroApi | Error>({
    queryKey: chaveNegociacoes(filtro),
    queryFn: () => listarNegociacoes(filtro),
    placeholderData: keepPreviousData,
  });
}

/** Totais dos cartões da gestão de vendas. */
export function useResumoNegociacoes(): UseQueryResult<ResumoNegociacoes, ErroApi | Error> {
  return useQuery<ResumoNegociacoes, ErroApi | Error>({
    queryKey: chaveResumoNegociacoes(),
    queryFn: buscarResumoNegociacoes,
  });
}

/**
 * Opções da efetivação (POST, 201). Refaz a família de vendas: a lista, os cartões e o catálogo (o carro sai de lá). No
 * sucesso, a mutação espera essa atualização; no erro (inclusive 409), a atualização roda SEM ser esperada, para o erro
 * aparecer na hora. A tela não precisa invalidar nada por conta própria.
 */
export function opcoesEfetivarVenda(queryClient: QueryClient): UseMutationOptions<Venda, ErroApi | Error, EfetivacaoVendaRequisicao> {
  return {
    mutationFn: efetivarVenda,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [CHAVE_VENDAS] }),
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: [CHAVE_VENDAS] });
    },
  };
}

/** Efetiva a venda a partir da proposta. Ver `opcoesEfetivarVenda`. */
export function useEfetivarVenda(): UseMutationResult<Venda, ErroApi | Error, EfetivacaoVendaRequisicao> {
  const queryClient = useQueryClient();
  return useMutation(opcoesEfetivarVenda(queryClient));
}

/** Dados do avanço da documentação. */
export interface AvancoDocumentacao {
  idVenda: number;
  statusDocumentacao: StatusDocumentacaoVenda;
}

/**
 * Opções do avanço da documentação (PATCH, 200). Refaz a lista e os cartões: a linha e os botões não ficam com o estágio
 * antigo. No sucesso, a mutação espera essa atualização; no erro (inclusive 409 de passo fora de ordem), a atualização roda
 * SEM ser esperada, para o erro aparecer na hora.
 */
export function opcoesAlterarDocumentacaoVenda(queryClient: QueryClient): UseMutationOptions<Venda, ErroApi | Error, AvancoDocumentacao> {
  return {
    mutationFn: ({ idVenda, statusDocumentacao }) => alterarDocumentacaoVenda(idVenda, statusDocumentacao),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveFamiliaGestaoVendas() }),
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: chaveFamiliaGestaoVendas() });
    },
  };
}

/** Avança o estágio da documentação. Ver `opcoesAlterarDocumentacaoVenda`. */
export function useAlterarDocumentacaoVenda(): UseMutationResult<Venda, ErroApi | Error, AvancoDocumentacao> {
  const queryClient = useQueryClient();
  return useMutation(opcoesAlterarDocumentacaoVenda(queryClient));
}
