/** Funções puras da gestão de vendas (P6-FE-03): endereço dos filtros, próxima etapa da documentação e sugestões. */
import type { TomEtiqueta } from '@/components/ui';
import type {
  EtapaNegociacao,
  FiltroNegociacoes,
  FormaPagamentoVenda,
  StatusDocumentacaoVenda,
} from '@/types/gestaoVendas';

/** Etapas na ordem do processo (filtro e rótulos). */
export const ETAPAS: readonly EtapaNegociacao[] = ['PROPOSTA_ENVIADA', 'DOCUMENTACAO_PENDENTE', 'EM_TRANSFERENCIA', 'CONCLUIDA'];

/** Opções do "Linhas por página" (o servidor aceita até 100). */
export const OPCOES_LINHAS_POR_PAGINA: readonly number[] = [10, 20, 50];

/** Padrão do servidor. */
export const LINHAS_POR_PAGINA_PADRAO = 20;

/** Tom da etiqueta de cada etapa (sempre com texto, nunca só cor). */
export const TOM_ETAPA: Readonly<Record<EtapaNegociacao, TomEtiqueta>> = {
  PROPOSTA_ENVIADA: 'pendente',
  DOCUMENTACAO_PENDENTE: 'neutro',
  EM_TRANSFERENCIA: 'pendente',
  CONCLUIDA: 'sucesso',
};

/** Próximo estágio da documentação (um passo), ou nulo quando já está concluída. */
export function proximaDocumentacao(atual: StatusDocumentacaoVenda): Exclude<StatusDocumentacaoVenda, 'PENDENTE'> | null {
  if (atual === 'PENDENTE') return 'EM_TRANSFERENCIA';
  if (atual === 'EM_TRANSFERENCIA') return 'CONCLUIDA';
  return null;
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

/** Nota fiscal digitada: aparada; vazia vira nula. Mais de 20 caracteres é erro (a coluna tem 20). */
export function normalizarNotaFiscal(texto: string): { valor: string | null; valida: boolean } {
  const aparada = texto.trim();
  return { valor: aparada.length > 0 ? aparada : null, valida: aparada.length <= 20 };
}
