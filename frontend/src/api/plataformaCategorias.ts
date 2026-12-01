/**
 * Chamadas da área da plataforma para categorias (contrato plataforma-categorias v1, parte 1). Só a empresa operadora
 * consegue: o servidor responde 401 sem token e 403 para quem não é ADMINISTRADOR da operadora. As telas usam estas
 * funções pelos hooks do TanStack Query, nunca direto.
 */
import { api } from './client';
import type { FiltroCategoriasPlataforma, RespostaCategoriasPlataforma, SituacaoFiltroCategoria } from '@/types/plataforma';

const CAMINHO_PLATAFORMA_CATEGORIAS = '/api/plataforma/categorias';

/** Parâmetros da query de GET /api/plataforma/categorias. */
export interface ParametrosListagemCategoriasPlataforma {
  situacao: SituacaoFiltroCategoria;
  pagina: number;
  tamanhoPagina: number;
}

/** Monta a query da lista: a situação vai sempre (o padrão do servidor é TODAS). */
export function montarParametrosCategoriasPlataforma(
  filtro: FiltroCategoriasPlataforma,
): ParametrosListagemCategoriasPlataforma {
  return {
    situacao: filtro.situacao,
    pagina: filtro.pagina,
    tamanhoPagina: filtro.tamanhoPagina,
  };
}

/** Lista paginada das categorias, com as desativadas conforme o filtro (200 PaginaVO). */
export async function listarCategoriasPlataforma(
  filtro: FiltroCategoriasPlataforma,
): Promise<RespostaCategoriasPlataforma> {
  const resposta = await api.get<RespostaCategoriasPlataforma>(CAMINHO_PLATAFORMA_CATEGORIAS, {
    params: montarParametrosCategoriasPlataforma(filtro),
  });
  return resposta.data;
}

/** Desativa (ativo = false) ou reativa (ativo = true) a categoria (204). Não existe exclusão. */
export async function alterarSituacaoCategoria(idCategoria: number, ativo: boolean): Promise<void> {
  await api.patch(`${CAMINHO_PLATAFORMA_CATEGORIAS}/${idCategoria}/situacao`, { ativo });
}
