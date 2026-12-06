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

/**
 * Parte da chave com a locadora. Fora da equipe da plataforma (`undefined`), nada entra e a chave é a de sempre. Na
 * equipe, entra o id da locadora ou nulo para "Todas", para as visões não dividirem o cache.
 */
function parteLocadoraDaChave(idLocadora: number | null | undefined): readonly unknown[] {
  return idLocadora === undefined ? [] : [idLocadora];
}

/** Página de negociações com os filtros. */
export function chaveNegociacoes(filtro: FiltroNegociacoes, idLocadora?: number | null): QueryKey {
  return [CHAVE_VENDAS, 'gestao', 'negociacoes', filtro, ...parteLocadoraDaChave(idLocadora)];
}

/** Totais dos cartões. */
export function chaveResumoNegociacoes(idLocadora?: number | null): QueryKey {
  return [CHAVE_VENDAS, 'gestao', 'resumo', ...parteLocadoraDaChave(idLocadora)];
}

/**
 * Página de negociações. A página anterior continua na tela até a nova chegar. `idLocadora` só é passado pela equipe da
 * plataforma (nulo = "Todas"); fora dela, fica `undefined` e a chamada é a de sempre.
 */
export function useNegociacoes(filtro: FiltroNegociacoes, idLocadora?: number | null): UseQueryResult<RespostaNegociacoes, ErroApi | Error> {
  return useQuery<RespostaNegociacoes, ErroApi | Error>({
    queryKey: chaveNegociacoes(filtro, idLocadora),
    queryFn: () => listarNegociacoes(filtro, idLocadora ?? undefined),
    placeholderData: keepPreviousData,
  });
}

/** Totais dos cartões da gestão de vendas. Mesma regra de `useNegociacoes` para a locadora. */
export function useResumoNegociacoes(idLocadora?: number | null): UseQueryResult<ResumoNegociacoes, ErroApi | Error> {
  return useQuery<ResumoNegociacoes, ErroApi | Error>({
    queryKey: chaveResumoNegociacoes(idLocadora),
    queryFn: () => buscarResumoNegociacoes(idLocadora ?? undefined),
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
