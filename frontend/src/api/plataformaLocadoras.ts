/**
 * Chamadas da área da plataforma para as locadoras (contrato plataforma-locadoras v1). Só a empresa operadora consegue: o
 * servidor responde 401 sem token e 403 para quem não é ADMINISTRADOR da operadora. As telas usam estas funções pelos
 * hooks do TanStack Query, nunca direto.
 */
import { api } from './client';
import type {
  FiltroLocadorasPlataforma,
  LocadoraPlataformaDetalhe,
  RespostaLocadorasPlataforma,
  SituacaoFiltroLocadora,
} from '@/types/plataformaLocadoras';

const CAMINHO_PLATAFORMA_LOCADORAS = '/api/plataforma/locadoras';

/** Parâmetros da query de GET /api/plataforma/locadoras. A busca só vai quando há texto. */
export interface ParametrosListagemLocadorasPlataforma {
  situacao: SituacaoFiltroLocadora;
  pagina: number;
  tamanhoPagina: number;
  busca?: string;
}

/** Monta a query da lista: a situação e a paginação sempre; a busca só quando existe. */
export function montarParametrosLocadorasPlataforma(
  filtro: FiltroLocadorasPlataforma,
): ParametrosListagemLocadorasPlataforma {
  const parametros: ParametrosListagemLocadorasPlataforma = {
    situacao: filtro.situacao,
    pagina: filtro.pagina,
    tamanhoPagina: filtro.tamanhoPagina,
  };
  if (filtro.busca !== undefined) parametros.busca = filtro.busca;
  return parametros;
}

/** Lista paginada das locadoras, ordenada pelo servidor (200 PaginaVO). */
export async function listarLocadorasPlataforma(
  filtro: FiltroLocadorasPlataforma,
): Promise<RespostaLocadorasPlataforma> {
  const resposta = await api.get<RespostaLocadorasPlataforma>(CAMINHO_PLATAFORMA_LOCADORAS, {
    params: montarParametrosLocadorasPlataforma(filtro),
  });
  return resposta.data;
}

/** Detalhe de uma locadora: contato, endereço e os números (200). */
export async function buscarLocadoraPlataforma(idEmpresa: number): Promise<LocadoraPlataformaDetalhe> {
  const resposta = await api.get<LocadoraPlataformaDetalhe>(`${CAMINHO_PLATAFORMA_LOCADORAS}/${idEmpresa}`);
  return resposta.data;
}

/** Desativa (ativo = false) ou reativa (ativo = true) a locadora (204). Não existe exclusão. */
export async function alterarSituacaoLocadora(idEmpresa: number, ativo: boolean): Promise<void> {
  await api.patch(`${CAMINHO_PLATAFORMA_LOCADORAS}/${idEmpresa}/situacao`, { ativo });
}
