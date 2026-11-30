import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query';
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

/** Efetiva a venda (POST, 201). Ao dar certo, atualiza a lista, os cartões e o catálogo (o carro sai de lá). */
export function useEfetivarVenda(): UseMutationResult<Venda, ErroApi | Error, EfetivacaoVendaRequisicao> {
  const queryClient = useQueryClient();
  return useMutation<Venda, ErroApi | Error, EfetivacaoVendaRequisicao>({
    mutationFn: efetivarVenda,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [CHAVE_VENDAS] }),
  });
}

/** Dados do avanço da documentação. */
export interface AvancoDocumentacao {
  idVenda: number;
  statusDocumentacao: StatusDocumentacaoVenda;
}

/** Avança o estágio da documentação (PATCH, 200). Ao dar certo, atualiza a lista e os cartões. */
export function useAlterarDocumentacaoVenda(): UseMutationResult<Venda, ErroApi | Error, AvancoDocumentacao> {
  const queryClient = useQueryClient();
  return useMutation<Venda, ErroApi | Error, AvancoDocumentacao>({
    mutationFn: ({ idVenda, statusDocumentacao }) => alterarDocumentacaoVenda(idVenda, statusDocumentacao),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaveFamiliaGestaoVendas() }),
  });
}
