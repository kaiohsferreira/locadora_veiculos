/**
 * Chamadas da área da plataforma para categorias (contrato plataforma-categorias v1, partes 1 e 2). Só a empresa
 * operadora consegue: o servidor responde 401 sem token e 403 para quem não é ADMINISTRADOR da operadora. As telas usam
 * estas funções pelos hooks do TanStack Query, nunca direto.
 */
import { api } from './client';
import { TEMPO_LIMITE_ENVIO_FOTO_MS } from './fotosVeiculo';
import type { CategoriaVeiculo } from '@/types/categorias';
import type { FiltroCategoriasPlataforma, RespostaCategoriasPlataforma, SituacaoFiltroCategoria } from '@/types/plataforma';

const CAMINHO_PLATAFORMA_CATEGORIAS = '/api/plataforma/categorias';

/** Nome do campo do arquivo no formulário da foto da categoria (contrato plataforma-categorias, parte 2). */
export const CAMPO_FOTO_CATEGORIA = 'foto';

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

function caminhoFotoCategoria(idCategoria: number): string {
  return `${CAMINHO_PLATAFORMA_CATEGORIAS}/${idCategoria}/foto`;
}

/**
 * Envia ou troca a foto da categoria (PUT multipart, campo "foto"). Devolve a categoria com `fotoCategoria` já assinada.
 * Não definir o Content-Type na mão: o navegador põe o boundary. Tempo limite próprio, como o da foto do veículo.
 */
export async function enviarFotoCategoria(idCategoria: number, arquivo: File): Promise<CategoriaVeiculo> {
  const formulario = new FormData();
  formulario.append(CAMPO_FOTO_CATEGORIA, arquivo, arquivo.name);
  const resposta = await api.put<CategoriaVeiculo>(caminhoFotoCategoria(idCategoria), formulario, {
    timeout: TEMPO_LIMITE_ENVIO_FOTO_MS,
  });
  return resposta.data;
}

/** Remove a foto da categoria (204). Categoria sem foto também responde 204. A linha da categoria continua. */
export async function removerFotoCategoria(idCategoria: number): Promise<void> {
  await api.delete(caminhoFotoCategoria(idCategoria));
}
