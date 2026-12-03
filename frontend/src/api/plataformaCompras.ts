/**
 * Chamadas da área de compras da plataforma (administrador geral, fatia 3): aluguéis, vendas e visão geral, só consulta
 * (contratos plataforma-alugueis, plataforma-vendas, plataforma-visao-geral v1 e a rota de opções de plataforma-locadoras
 * v2). Só a empresa operadora consegue: 401 sem token e 403 para quem não é ADMINISTRADOR da operadora. As telas usam estas
 * funções pelos hooks do TanStack Query, nunca direto.
 */
import { api } from './client';
import type {
  DetalheLocacao,
  DetalheProposta,
  DetalheReserva,
  DetalheVenda,
  FiltroLocacoes,
  FiltroPropostas,
  FiltroReservas,
  FiltroVendas,
  FiltroVisaoGeral,
  LinhaLocacao,
  LinhaProposta,
  LinhaReserva,
  LinhaVenda,
  OpcoesLocadorasCompras,
  PaginaCompras,
  VisaoGeralCompras,
} from '@/types/plataformaCompras';

const CAMINHO_PLATAFORMA = '/api/plataforma';

/** Parâmetros de query aceitos pelo axios: texto ou número. */
export type ParametrosConsultaCompras = Record<string, string | number>;

/**
 * Monta a query: só os campos preenchidos. Ausente, nulo e texto vazio não vão para a API (assim o servidor aplica o
 * padrão dele, inclusive o período).
 */
export function montarParametrosCompras<T extends object>(filtro: T): ParametrosConsultaCompras {
  const parametros: ParametrosConsultaCompras = {};
  for (const [chave, valor] of Object.entries(filtro)) {
    if (typeof valor === 'number' || (typeof valor === 'string' && valor !== '')) {
      parametros[chave] = valor;
    }
  }
  return parametros;
}

// Aluguéis: reservas e locações ---------------------------------------------------------------------------------------

/** GET /api/plataforma/alugueis/reservas (200 página de reservas). */
export async function listarReservasPlataforma(filtro: FiltroReservas): Promise<PaginaCompras<LinhaReserva>> {
  const resposta = await api.get<PaginaCompras<LinhaReserva>>(`${CAMINHO_PLATAFORMA}/alugueis/reservas`, {
    params: montarParametrosCompras(filtro),
  });
  return resposta.data;
}

/** GET /api/plataforma/alugueis/reservas/{id} (200 detalhe da reserva; 404 com o texto do servidor). */
export async function buscarReservaPlataforma(idReserva: number): Promise<DetalheReserva> {
  const resposta = await api.get<DetalheReserva>(`${CAMINHO_PLATAFORMA}/alugueis/reservas/${idReserva}`);
  return resposta.data;
}

/** GET /api/plataforma/alugueis/locacoes (200 página de locações). */
export async function listarLocacoesPlataforma(filtro: FiltroLocacoes): Promise<PaginaCompras<LinhaLocacao>> {
  const resposta = await api.get<PaginaCompras<LinhaLocacao>>(`${CAMINHO_PLATAFORMA}/alugueis/locacoes`, {
    params: montarParametrosCompras(filtro),
  });
  return resposta.data;
}

/** GET /api/plataforma/alugueis/locacoes/{id} (200 detalhe da locação; 404 com o texto do servidor). */
export async function buscarLocacaoPlataforma(idLocacao: number): Promise<DetalheLocacao> {
  const resposta = await api.get<DetalheLocacao>(`${CAMINHO_PLATAFORMA}/alugueis/locacoes/${idLocacao}`);
  return resposta.data;
}

// Vendas de seminovos e propostas de compra --------------------------------------------------------------------------

/** GET /api/plataforma/vendas (200 página de vendas). */
export async function listarVendasPlataforma(filtro: FiltroVendas): Promise<PaginaCompras<LinhaVenda>> {
  const resposta = await api.get<PaginaCompras<LinhaVenda>>(`${CAMINHO_PLATAFORMA}/vendas`, {
    params: montarParametrosCompras(filtro),
  });
  return resposta.data;
}

/** GET /api/plataforma/vendas/{id} (200 detalhe da venda; 404 com o texto do servidor). */
export async function buscarVendaPlataforma(idVenda: number): Promise<DetalheVenda> {
  const resposta = await api.get<DetalheVenda>(`${CAMINHO_PLATAFORMA}/vendas/${idVenda}`);
  return resposta.data;
}

/** GET /api/plataforma/vendas/propostas (200 página de propostas). */
export async function listarPropostasPlataforma(filtro: FiltroPropostas): Promise<PaginaCompras<LinhaProposta>> {
  const resposta = await api.get<PaginaCompras<LinhaProposta>>(`${CAMINHO_PLATAFORMA}/vendas/propostas`, {
    params: montarParametrosCompras(filtro),
  });
  return resposta.data;
}

/** GET /api/plataforma/vendas/propostas/{id} (200 detalhe da proposta; 404 com o texto do servidor). */
export async function buscarPropostaPlataforma(idProposta: number): Promise<DetalheProposta> {
  const resposta = await api.get<DetalheProposta>(`${CAMINHO_PLATAFORMA}/vendas/propostas/${idProposta}`);
  return resposta.data;
}

// Visão geral ----------------------------------------------------------------------------------------------------------

/** GET /api/plataforma/visao-geral (200; só quantidades, nenhum valor em reais). */
export async function buscarVisaoGeralPlataforma(filtro: FiltroVisaoGeral): Promise<VisaoGeralCompras> {
  const resposta = await api.get<VisaoGeralCompras>(`${CAMINHO_PLATAFORMA}/visao-geral`, {
    params: montarParametrosCompras(filtro),
  });
  return resposta.data;
}

// Opções de locadoras (filtro "Locadora") ----------------------------------------------------------------------------

/** GET /api/plataforma/locadoras/opcoes (200; lista leve para o filtro, sem parâmetros). */
export async function buscarOpcoesLocadorasPlataforma(): Promise<OpcoesLocadorasCompras> {
  const resposta = await api.get<OpcoesLocadorasCompras>(`${CAMINHO_PLATAFORMA}/locadoras/opcoes`);
  return resposta.data;
}
