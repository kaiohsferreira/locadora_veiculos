/**
 * Chamadas da gestão de vendas e negociações (P6-BE-03 e P6-BE-04, /api/vendas). Quem acessa: ver, VENDEDOR, ADMINISTRADOR e
 * FINANCEIRO; operar, VENDEDOR e ADMINISTRADOR (o servidor confere a cada chamada). As telas usam estas
 * funções pelos hooks do TanStack Query, nunca direto. Erros chegam como ErroApi (400, 404, 409).
 */
import { api } from './client';
import type {
  EfetivacaoVendaRequisicao,
  FiltroNegociacoes,
  ResumoNegociacoes,
  RespostaNegociacoes,
  StatusDocumentacaoVenda,
  Venda,
} from '@/types/gestaoVendas';

const CAMINHO_VENDAS = '/api/vendas';

/** Parâmetros da query da listagem. */
export type ParametrosNegociacoes = Record<string, string | number>;

/**
 * Monta a query: página e tamanho sempre; etapa só quando escolhida; `idLocadora` só na visão da equipe da plataforma
 * (quando informado, nunca vazio).
 */
export function montarParametrosNegociacoes(filtro: FiltroNegociacoes, idLocadora?: number): ParametrosNegociacoes {
  const parametros: ParametrosNegociacoes = { pagina: filtro.pagina, tamanhoPagina: filtro.tamanhoPagina };
  if (filtro.etapa !== undefined) parametros.etapa = filtro.etapa;
  if (idLocadora !== undefined) parametros.idLocadora = idLocadora;
  return parametros;
}

/** Resposta vazia ou sem lista vira página vazia, para a tela não quebrar. */
function normalizarNegociacoes(corpo: unknown, filtro: FiltroNegociacoes): RespostaNegociacoes {
  const objeto = corpo as Partial<RespostaNegociacoes> | null | undefined;
  if (objeto === null || typeof objeto !== 'object' || !Array.isArray(objeto.itens)) {
    return { itens: [], total: 0, pagina: filtro.pagina, tamanhoPagina: filtro.tamanhoPagina };
  }
  return {
    itens: objeto.itens,
    total: typeof objeto.total === 'number' ? objeto.total : objeto.itens.length,
    pagina: typeof objeto.pagina === 'number' ? objeto.pagina : filtro.pagina,
    tamanhoPagina: typeof objeto.tamanhoPagina === 'number' ? objeto.tamanhoPagina : filtro.tamanhoPagina,
  };
}

/** Página de negociações (200). Na equipe da plataforma, `idLocadora` filtra a locadora (sem ele, todas). */
export async function listarNegociacoes(filtro: FiltroNegociacoes, idLocadora?: number): Promise<RespostaNegociacoes> {
  const resposta = await api.get<RespostaNegociacoes>(`${CAMINHO_VENDAS}/negociacoes`, {
    params: montarParametrosNegociacoes(filtro, idLocadora),
  });
  return normalizarNegociacoes(resposta.data, filtro);
}

/** Totais dos cartões (200). Na equipe da plataforma, `idLocadora` restringe os totais à locadora (sem ele, todas). */
export async function buscarResumoNegociacoes(idLocadora?: number): Promise<ResumoNegociacoes> {
  const url = `${CAMINHO_VENDAS}/negociacoes/resumo`;
  const resposta =
    idLocadora === undefined
      ? await api.get<ResumoNegociacoes>(url)
      : await api.get<ResumoNegociacoes>(url, { params: { idLocadora } });
  return resposta.data;
}

/** Efetiva a venda a partir da proposta (201). 409 para veículo locado (RP-11), já vendido, indisponível ou nota repetida. */
export async function efetivarVenda(requisicao: EfetivacaoVendaRequisicao): Promise<Venda> {
  const resposta = await api.post<Venda>(CAMINHO_VENDAS, requisicao);
  return resposta.data;
}

/** Avança o estágio da documentação (200). 409 fora do caminho PENDENTE → EM_TRANSFERENCIA → CONCLUIDA. */
export async function alterarDocumentacaoVenda(idVenda: number, statusDocumentacao: StatusDocumentacaoVenda): Promise<Venda> {
  const resposta = await api.patch<Venda>(`${CAMINHO_VENDAS}/${idVenda}/documentacao`, { statusDocumentacao });
  return resposta.data;
}
