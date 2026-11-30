/** Funções puras da gestão de vendas (P6-FE-03): endereço dos filtros, próxima etapa da documentação e sugestões. */
import type {
  EtapaNegociacao,
  FiltroNegociacoes,
  FormaPagamentoVenda,
  StatusDocumentacaoVenda,
} from '@/types/gestaoVendas';

/** Etapas na ordem do processo (filtro e rótulos). São as quatro do sistema: o indicador da linha tem quatro passos. */
export const ETAPAS: readonly EtapaNegociacao[] = ['PROPOSTA_ENVIADA', 'DOCUMENTACAO_PENDENTE', 'EM_TRANSFERENCIA', 'CONCLUIDA'];

/** Opções do "Linhas por página" (o servidor aceita até 100). */
export const OPCOES_LINHAS_POR_PAGINA: readonly number[] = [10, 20, 50];

/** Padrão do servidor. */
export const LINHAS_POR_PAGINA_PADRAO = 20;

/** Formas de pagamento da venda, na ordem do campo da janela. */
export const FORMAS_PAGAMENTO_VENDA: readonly FormaPagamentoVenda[] = ['A_VISTA', 'FINANCIAMENTO', 'CONSORCIO'];

/** Ícone de cada passo do indicador quando ele é o atual (o desenho 17 usa um ícone por passo). */
export const ICONE_PASSO: Readonly<Record<EtapaNegociacao, string>> = {
  PROPOSTA_ENVIADA: 'edit_note',
  DOCUMENTACAO_PENDENTE: 'hourglass_top',
  EM_TRANSFERENCIA: 'sync',
  CONCLUIDA: 'task_alt',
};

/** Ícone da forma de pagamento na linha (o desenho 17 mostra um ícone ao lado da forma). */
export const ICONE_FORMA_PAGAMENTO: Readonly<Record<FormaPagamentoVenda, string>> = {
  A_VISTA: 'bolt',
  FINANCIAMENTO: 'account_balance',
  CONSORCIO: 'verified',
};

/**
 * Cor do ícone da forma de pagamento, como no desenho 17 (que varia por forma). À vista é o navy profundo do desenho
 * (`text-navy-profundo`); financiamento é o laranja de ação. Consórcio é o azul `#22496e` do desenho, que não existe no tema:
 * fica no laranja de ação até o Kaio decidir (listado no relatório).
 */
export const CLASSE_ICONE_FORMA_PAGAMENTO: Readonly<Record<FormaPagamentoVenda, string>> = {
  A_VISTA: 'text-navy-profundo',
  FINANCIAMENTO: 'text-orange-acao',
  CONSORCIO: 'text-orange-acao',
};

/** Situação de um passo do indicador de etapas. */
export type SituacaoPasso = 'feito' | 'atual' | 'concluido' | 'pendente';

/** Posição da etapa no processo (0 a 3). */
export function indiceEtapa(etapa: EtapaNegociacao): number {
  return ETAPAS.indexOf(etapa);
}

/**
 * Situação do passo `indice` quando a etapa atual é `etapa`. Antes da atual: feito. A atual: "atual", ou "concluido" quando
 * a etapa é CONCLUIDA (último passo, em destaque de conclusão). Depois: pendente.
 */
export function situacaoPasso(etapa: EtapaNegociacao, indice: number): SituacaoPasso {
  const atual = indiceEtapa(etapa);
  if (indice < atual) return 'feito';
  if (indice === atual) return etapa === 'CONCLUIDA' ? 'concluido' : 'atual';
  return 'pendente';
}

/** Próximo estágio da documentação (um passo), ou nulo quando já está concluída. */
export function proximaDocumentacao(atual: StatusDocumentacaoVenda): Exclude<StatusDocumentacaoVenda, 'PENDENTE'> | null {
  if (atual === 'PENDENTE') return 'EM_TRANSFERENCIA';
  if (atual === 'EM_TRANSFERENCIA') return 'CONCLUIDA';
  return null;
}

/** Concluir a transferência é definitivo (RF-29): pede confirmação antes de gravar. */
export function exigeConfirmacao(proximo: Exclude<StatusDocumentacaoVenda, 'PENDENTE'>): boolean {
  return proximo === 'CONCLUIDA';
}

/** Forma de pagamento sugerida pela proposta: 1 parcela é à vista; mais de uma, financiamento. */
export function formaSugerida(numeroParcelas: number): FormaPagamentoVenda {
  return numeroParcelas <= 1 ? 'A_VISTA' : 'FINANCIAMENTO';
}

/** Inteiro positivo do endereço; qualquer outra coisa é ignorada. */
function inteiroPositivo(texto: string | null): number | null {
  if (texto === null || !/^\d{1,9}$/.test(texto)) return null;
  const numero = Number(texto);
  return numero >= 1 ? numero : null;
}

/** Lê os filtros do endereço (`?etapa=EM_TRANSFERENCIA&pagina=2&linhas=50`). Valor inválido é ignorado. */
export function lerFiltroNegociacoes(parametros: URLSearchParams): FiltroNegociacoes {
  const linhas = inteiroPositivo(parametros.get('linhas'));
  const etapa = parametros.get('etapa');
  const filtro: FiltroNegociacoes = {
    pagina: inteiroPositivo(parametros.get('pagina')) ?? 1,
    tamanhoPagina: linhas !== null && OPCOES_LINHAS_POR_PAGINA.includes(linhas) ? linhas : LINHAS_POR_PAGINA_PADRAO,
  };
  if (etapa !== null && (ETAPAS as readonly string[]).includes(etapa)) filtro.etapa = etapa as EtapaNegociacao;
  return filtro;
}

/** Escreve os filtros no endereço: só a etapa escolhida, a página quando não é a primeira e as linhas fora do padrão. */
export function escreverFiltroNegociacoes(filtro: FiltroNegociacoes): URLSearchParams {
  const parametros = new URLSearchParams();
  if (filtro.etapa !== undefined) parametros.set('etapa', filtro.etapa);
  if (filtro.pagina > 1) parametros.set('pagina', String(filtro.pagina));
  if (filtro.tamanhoPagina !== LINHAS_POR_PAGINA_PADRAO) parametros.set('linhas', String(filtro.tamanhoPagina));
  return parametros;
}

/** Tamanho máximo da nota fiscal (a coluna venda.numero_nota_fiscal tem 20). */
export const TAMANHO_MAXIMO_NOTA_FISCAL = 20;

/** Nota fiscal digitada: aparada; vazia vira nula. Mais de 20 caracteres é erro (a coluna tem 20). */
export function normalizarNotaFiscal(texto: string): { valor: string | null; valida: boolean } {
  const aparada = texto.trim();
  return { valor: aparada.length > 0 ? aparada : null, valida: aparada.length <= TAMANHO_MAXIMO_NOTA_FISCAL };
}
