import type { EstagioDocumentacaoVenda, FiltroVendas, FormaPagamentoVenda, SituacaoPropostaCompra } from '@/types/plataformaCompras';
import {
  PARAMETRO_ESTAGIO,
  PARAMETRO_FORMA,
  TAMANHO_PAGINA_LISTAGEM,
  lerEstadoListagem,
  lerSituacaoListagem,
} from '@/features/plataforma/compartilhado/parametrosListagem';

/** Os parâmetros de estágio e forma moram no arquivo comum; reexportados aqui para os imports da área. */
export { PARAMETRO_ESTAGIO, PARAMETRO_FORMA };

/** Abre a gaveta da venda (id) e da proposta (id). */
export const PARAMETRO_VENDA = 'venda';
export const PARAMETRO_PROPOSTA = 'proposta';

export const ESTAGIOS_VENDA: readonly EstagioDocumentacaoVenda[] = ['PENDENTE', 'EM_TRANSFERENCIA', 'CONCLUIDA'];
export const FORMAS_VENDA: readonly FormaPagamentoVenda[] = ['A_VISTA', 'FINANCIAMENTO', 'CONSORCIO'];
/** As quatro situações: a plataforma vê todas (a locadora vê só ENVIADA e ACEITA). */
export const SITUACOES_PROPOSTA: readonly SituacaoPropostaCompra[] = ['ENVIADA', 'ACEITA', 'RECUSADA', 'CANCELADA'];

/** Estado da aba de vendas lido do endereço. */
export interface EstadoVendas {
  idLocadora: number | undefined;
  estagio: EstagioDocumentacaoVenda | undefined;
  forma: FormaPagamentoVenda | undefined;
  de: string | undefined;
  ate: string | undefined;
  pagina: number;
  idGaveta: number | null;
}

/** Lê o endereço da aba de vendas (estágio, forma, período, página e gaveta). */
export function lerEstadoVendas(busca: URLSearchParams): EstadoVendas {
  // Vendas não têm situação própria (estágio e forma são os seus filtros): a leitura comum sem lista de situações.
  const base = lerEstadoListagem<string>(busca, [], PARAMETRO_VENDA);
  return {
    idLocadora: base.idLocadora,
    estagio: lerSituacaoListagem(busca.get(PARAMETRO_ESTAGIO), ESTAGIOS_VENDA),
    forma: lerSituacaoListagem(busca.get(PARAMETRO_FORMA), FORMAS_VENDA),
    de: base.de,
    ate: base.ate,
    pagina: base.pagina,
    idGaveta: base.idGaveta,
  };
}

/** Filtro da lista de vendas (sem datas quando o endereço não tem; o servidor decide o padrão). */
export function montarFiltroVendas(estado: EstadoVendas): FiltroVendas {
  const filtro: FiltroVendas = { pagina: estado.pagina, tamanhoPagina: TAMANHO_PAGINA_LISTAGEM };
  if (estado.idLocadora !== undefined) filtro.idLocadora = estado.idLocadora;
  if (estado.estagio !== undefined) filtro.estagio = estado.estagio;
  if (estado.forma !== undefined) filtro.forma = estado.forma;
  if (estado.de !== undefined && estado.ate !== undefined) {
    filtro.de = estado.de;
    filtro.ate = estado.ate;
  }
  return filtro;
}

/** Há algum filtro diferente do padrão (escolhe a mensagem do estado vazio). */
export function temFiltroVendas(estado: EstadoVendas): boolean {
  return (
    estado.idLocadora !== undefined ||
    estado.estagio !== undefined ||
    estado.forma !== undefined ||
    estado.de !== undefined ||
    estado.ate !== undefined
  );
}
