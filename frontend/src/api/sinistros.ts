/**
 * Chamadas do sinistro (P9-BE-02 e P9-BE-03, /api/sinistros). Quem acessa: ADMINISTRATIVO, GESTOR_FROTA e ADMINISTRADOR
 * (Z7); o servidor confere a cada chamada. As telas usam estas funções pelos hooks do TanStack Query, nunca direto. Erros
 * chegam como ErroApi (400, 404, 409, 502 da seguradora).
 */
import { api } from './client';
import type {
  AlteracaoStatusSinistroRequisicao,
  FiltroSinistros,
  RegistroHistoricoSinistro,
  RespostaSinistros,
  Sinistro,
} from '@/types/sinistros';

const CAMINHO_SINISTROS = '/api/sinistros';

/** Resposta vazia ou sem lista vira página vazia, para a tela não quebrar. */
function normalizarSinistros(corpo: unknown, filtro: FiltroSinistros): RespostaSinistros {
  const objeto = corpo as Partial<RespostaSinistros> | null | undefined;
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

/** Lista paginada dos sinistros da locadora, do mais recente para o mais antigo (200). */
export async function listarSinistros(filtro: FiltroSinistros): Promise<RespostaSinistros> {
  // A locadora só vai na query quando a equipe da plataforma escolheu uma (nunca `idLocadora` vazio).
  const parametros: Record<string, number> = { pagina: filtro.pagina, tamanhoPagina: filtro.tamanhoPagina };
  if (typeof filtro.idLocadora === 'number') parametros.idLocadora = filtro.idLocadora;
  const resposta = await api.get<RespostaSinistros>(CAMINHO_SINISTROS, { params: parametros });
  return normalizarSinistros(resposta.data, filtro);
}

/**
 * Quantos sinistros seguem em aberto (status ABERTO), com a mesma locadora da lista (uma linha só, para o `total`).
 * Sem `total` numérico na resposta devolve nulo, que é "sem dado": a frase não aparece. Não usa o recuo da lista
 * paginada (que põe `itens.length` no lugar do total), porque com `tamanhoPagina=1` ele daria 1 com mais sinistros.
 */
export async function contarSinistrosEmAberto(idLocadora?: number | null): Promise<number | null> {
  const parametros: Record<string, number | string> = { pagina: 1, tamanhoPagina: 1, status: 'ABERTO' };
  if (typeof idLocadora === 'number') parametros.idLocadora = idLocadora;
  const resposta = await api.get<RespostaSinistros>(CAMINHO_SINISTROS, { params: parametros });
  const total = (resposta.data as Partial<RespostaSinistros> | null | undefined)?.total;
  return typeof total === 'number' ? total : null;
}

/** Um sinistro pelo id (200; 404 quando não existe na locadora). */
export async function buscarSinistro(idSinistro: number): Promise<Sinistro> {
  const resposta = await api.get<Sinistro>(`${CAMINHO_SINISTROS}/${idSinistro}`);
  return resposta.data;
}

/** Linha do tempo do sinistro (200). Resposta sem lista vira lista vazia. */
export async function buscarHistoricoSinistro(idSinistro: number): Promise<RegistroHistoricoSinistro[]> {
  const resposta = await api.get<RegistroHistoricoSinistro[]>(`${CAMINHO_SINISTROS}/${idSinistro}/historico`);
  return Array.isArray(resposta.data) ? resposta.data : [];
}

/** Muda o status pelos caminhos permitidos (200; 409 fora deles ou mudado por outra pessoa ao mesmo tempo). */
export async function alterarStatusSinistro(idSinistro: number, requisicao: AlteracaoStatusSinistroRequisicao): Promise<Sinistro> {
  const resposta = await api.patch<Sinistro>(`${CAMINHO_SINISTROS}/${idSinistro}/status`, requisicao);
  return resposta.data;
}

/** Atualiza com a seguradora (200; 409 sem apólice; 502 seguradora fora do ar). */
export async function sincronizarSinistro(idSinistro: number): Promise<Sinistro> {
  const resposta = await api.post<Sinistro>(`${CAMINHO_SINISTROS}/${idSinistro}/sincronizacao`);
  return resposta.data;
}
