import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from '@tanstack/react-query';
import { enviarFotoCategoria, removerFotoCategoria } from '@/api/plataformaCategorias';
import type { ErroApi } from '@/types/api';
import type { CategoriaVeiculo, FotoCategoria } from '@/types/categorias';
import type { RespostaCategoriasPlataforma } from '@/types/plataforma';
import { CHAVE_PLATAFORMA_CATEGORIAS, invalidarCategorias } from './useCategoriasPlataforma';

/**
 * Grava a foto (ou a falta dela) e a frase de erro na linha da lista da plataforma. Assim a miniatura da gaveta muda na
 * hora, sem esperar a nova leitura da lista; a leitura vem logo depois, pela invalidação.
 */
function gravarFotoNaLista(
  queryClient: QueryClient,
  idCategoria: number,
  foto: FotoCategoria | null,
  erro: string | null,
): void {
  queryClient.setQueriesData<RespostaCategoriasPlataforma>({ queryKey: [CHAVE_PLATAFORMA_CATEGORIAS, 'lista'] }, (dados) => {
    if (dados === undefined) return dados;
    return {
      ...dados,
      itens: dados.itens.map((item) =>
        item.idCategoria === idCategoria ? { ...item, fotoCategoria: foto, erroFotoCategoria: erro } : item,
      ),
    };
  });
}

/** Variáveis do envio da foto: a categoria e o arquivo já reduzido (ou o original). */
export interface VariaveisEnviarFotoCategoria {
  idCategoria: number;
  arquivo: File;
}

/**
 * Envia ou troca a foto da categoria (200 com a categoria). A foto tem rota própria: não passa pelo botão Salvar da
 * gaveta. Ao dar certo, grava a foto na linha da lista e invalida a lista da plataforma e a lista pública de categorias.
 */
export function useEnviarFotoCategoria(): UseMutationResult<CategoriaVeiculo, ErroApi | Error, VariaveisEnviarFotoCategoria> {
  const queryClient = useQueryClient();
  return useMutation<CategoriaVeiculo, ErroApi | Error, VariaveisEnviarFotoCategoria>({
    mutationFn: ({ idCategoria, arquivo }) => enviarFotoCategoria(idCategoria, arquivo),
    onSuccess: (categoria, { idCategoria }) => {
      gravarFotoNaLista(queryClient, idCategoria, categoria.fotoCategoria ?? null, categoria.erroFotoCategoria ?? null);
      return invalidarCategorias(queryClient);
    },
  });
}

/** Remove a foto da categoria (204; também quando não há foto). Ao dar certo, invalida as duas listas. */
export function useRemoverFotoCategoria(): UseMutationResult<void, ErroApi | Error, number> {
  const queryClient = useQueryClient();
  return useMutation<void, ErroApi | Error, number>({
    mutationFn: (idCategoria) => removerFotoCategoria(idCategoria),
    onSuccess: (_resultado, idCategoria) => {
      gravarFotoNaLista(queryClient, idCategoria, null, null);
      return invalidarCategorias(queryClient);
    },
  });
}
