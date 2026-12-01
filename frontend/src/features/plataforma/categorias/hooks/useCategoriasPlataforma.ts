import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { criarCategoria, editarCategoria } from '@/api/categorias';
import { alterarSituacaoCategoria, listarCategoriasPlataforma } from '@/api/plataformaCategorias';
import { CHAVE_CATEGORIAS } from '@/features/frota/hooks/chavesVeiculos';
import type { ErroApi } from '@/types/api';
import type { CategoriaVeiculo, RequisicaoCategoria } from '@/types/categorias';
import type { FiltroCategoriasPlataforma, RespostaCategoriasPlataforma } from '@/types/plataforma';

/** Família das categorias da plataforma: as mutações invalidam esta raiz para atualizar a lista do administrador. */
export const CHAVE_PLATAFORMA_CATEGORIAS = 'plataformaCategorias';

/**
 * Lista paginada da plataforma. Ao trocar de página ou de situação, mantém a lista anterior na tela até a nova chegar.
 * Erros 4xx não são repetidos automaticamente (regra do QueryClient).
 */
export function useCategoriasPlataforma(
  filtro: FiltroCategoriasPlataforma,
): UseQueryResult<RespostaCategoriasPlataforma, ErroApi | Error> {
  return useQuery<RespostaCategoriasPlataforma, ErroApi | Error>({
    queryKey: [CHAVE_PLATAFORMA_CATEGORIAS, 'lista', filtro],
    queryFn: () => listarCategoriasPlataforma(filtro),
    placeholderData: keepPreviousData,
  });
}

/**
 * Depois de criar, editar, desativar ou reativar: a lista da plataforma e a lista pública de categorias (página inicial
 * e filtros) são invalidadas, para nenhuma das duas mostrar a situação antiga.
 */
export function invalidarCategorias(queryClient: QueryClient): Promise<unknown> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: [CHAVE_PLATAFORMA_CATEGORIAS] }),
    queryClient.invalidateQueries({ queryKey: [CHAVE_CATEGORIAS] }),
  ]);
}

/** Cria uma categoria (201). Ao dar certo, invalida a lista da plataforma e a lista pública. */
export function useCriarCategoria(): UseMutationResult<CategoriaVeiculo, ErroApi | Error, RequisicaoCategoria> {
  const queryClient = useQueryClient();
  return useMutation<CategoriaVeiculo, ErroApi | Error, RequisicaoCategoria>({
    mutationFn: (requisicao) => criarCategoria(requisicao),
    onSuccess: () => invalidarCategorias(queryClient),
  });
}

/** Variáveis da edição: a categoria (id) e os valores novos. */
export interface VariaveisEditarCategoria {
  idCategoria: number;
  requisicao: RequisicaoCategoria;
}

/** Edita uma categoria ativa (204). Ao dar certo, invalida a lista da plataforma e a lista pública. */
export function useEditarCategoria(): UseMutationResult<void, ErroApi | Error, VariaveisEditarCategoria> {
  const queryClient = useQueryClient();
  return useMutation<void, ErroApi | Error, VariaveisEditarCategoria>({
    mutationFn: ({ idCategoria, requisicao }) => editarCategoria(idCategoria, requisicao),
    onSuccess: () => invalidarCategorias(queryClient),
  });
}

/** Variáveis da troca de situação: a categoria e a situação pedida (ativo = true reativa, false desativa). */
export interface VariaveisSituacaoCategoria {
  idCategoria: number;
  ativo: boolean;
}

/** Desativa ou reativa uma categoria (204). Ao dar certo, invalida a lista da plataforma e a lista pública. */
export function useAlterarSituacaoCategoria(): UseMutationResult<void, ErroApi | Error, VariaveisSituacaoCategoria> {
  const queryClient = useQueryClient();
  return useMutation<void, ErroApi | Error, VariaveisSituacaoCategoria>({
    mutationFn: ({ idCategoria, ativo }) => alterarSituacaoCategoria(idCategoria, ativo),
    onSuccess: () => invalidarCategorias(queryClient),
  });
}
