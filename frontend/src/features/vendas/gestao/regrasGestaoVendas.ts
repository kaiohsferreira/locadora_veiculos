/** Funções puras da gestão de vendas (P6-FE-03): endereço dos filtros, próxima etapa da documentação e sugestões. */
import {
  GESTAO_VENDAS_MENU_DETALHES,
  GESTAO_VENDAS_MENU_VEICULO,
  GESTAO_VENDAS_MENU_VEICULO_LEITURA,
} from '@/lib/mensagensGestaoVendas';
import type { LocadoraCruaDaLinha } from '@/types/consultaPlataforma';
import type {
  EtapaNegociacao,
  FiltroNegociacoes,
  FormaPagamentoVenda,
  Negociacao,
  StatusDocumentacaoVenda,
} from '@/types/gestaoVendas';

/**
 * Id e nome da locadora que a linha traz do servidor (só na visão da equipe da plataforma). Fica aqui para a tabela e a
 * janela de detalhes lerem do mesmo jeito.
 */
export function locadoraDaNegociacao(negociacao: Pick<Negociacao, 'idLocadora' | 'nomeLocadora'>): LocadoraCruaDaLinha {
  return { idLocadora: negociacao.idLocadora, nomeLocadora: negociacao.nomeLocadora };
}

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
 * (`text-navy-profundo`); financiamento é o laranja de ação; consórcio é o azul do desenho (`#22496e`, token
 * `venda.consorcio`, aprovado pelo Kaio em 30/11/2026, N10).
 */
export const CLASSE_ICONE_FORMA_PAGAMENTO: Readonly<Record<FormaPagamentoVenda, string>> = {
  A_VISTA: 'text-navy-profundo',
  FINANCIAMENTO: 'text-orange-acao',
  CONSORCIO: 'text-venda-consorcio',
};

/** Itens do menu de três pontos de uma linha (N2). "detalhes" abre a janela de leitura; "veiculo" vai ao cadastro da frota. */
export type ChaveItemMenuNegociacao = 'detalhes' | 'veiculo';

export interface ItemMenuNegociacao {
  chave: ChaveItemMenuNegociacao;
  rotulo: string;
  perigoso: boolean;
}

/**
 * Itens do menu de uma linha. Só quem opera a tela tem menu (M1, e o FINANCEIRO não vê nem o botão). Quem opera vê
 * "Ver detalhes da negociação" e o cadastro do veículo: "Abrir cadastro do veículo" para quem pode cadastrar e alterar
 * (Z8: GESTOR_FROTA e ADMINISTRADOR), e "Ver cadastro do veículo" para os demais, que abre em modo leitura (lote 4). Assim
 * o VENDEDOR volta a ter o item. `podeOperar` vem de `podeOperarVendas(cargo)` e `podeEditarVeiculo` de
 * `podeCadastrarEditarVeiculo(cargo)`.
 */
export function itensMenuNegociacao(podeOperar: boolean, podeEditarVeiculo: boolean): readonly ItemMenuNegociacao[] {
  if (!podeOperar) return [];
  return [
    { chave: 'detalhes', rotulo: GESTAO_VENDAS_MENU_DETALHES, perigoso: false },
    {
      chave: 'veiculo',
      rotulo: podeEditarVeiculo ? GESTAO_VENDAS_MENU_VEICULO : GESTAO_VENDAS_MENU_VEICULO_LEITURA,
      perigoso: false,
    },
  ];
}

/** Lista onde a linha aparece: a tabela (desktop) ou os cartões (celular). A mesma negociação aparece nas duas. */
export type ListaNegociacoes = 'tabela' | 'cartoes';

/**
 * Chave do menu aberto. Só um menu fica aberto por vez, e a linha existe duas vezes (tabela e cartões): a chave inclui a
 * lista, para os dois não abrirem juntos.
 */
export function chaveMenuNegociacao(lista: ListaNegociacoes, idPropostaCompra: number): string {
  return `${lista}-${idPropostaCompra}`;
}

/**
 * O menu aberto só continua aberto enquanto a linha dele está na lista atual (AJ2). Troca de página, de filtro ou uma
 * atualização que tira a linha fecha o menu; quando a linha volta, ele não reabre sozinho. Devolve a chave ou nulo.
 */
export function menuAbertoNaLista(chave: string | null, itens: readonly { idPropostaCompra: number }[]): string | null {
  if (chave === null) return null;
  const existe = itens.some(
    (n) => chave === chaveMenuNegociacao('tabela', n.idPropostaCompra) || chave === chaveMenuNegociacao('cartoes', n.idPropostaCompra),
  );
  return existe ? chave : null;
}

/**
 * A negociação aberta na janela de detalhes, procurada na lista atual pelo id (AJ3). A janela guarda só o id: a linha que
 * ela mostra é sempre a da lista atual, e nulo quando a linha não existe mais (a janela fecha).
 */
export function negociacaoDaLista<T extends { idPropostaCompra: number }>(itens: readonly T[], idPropostaCompra: number | null): T | null {
  if (idPropostaCompra === null) return null;
  return itens.find((n) => n.idPropostaCompra === idPropostaCompra) ?? null;
}

/**
 * Trimestre do ano pela data (hora local): 1 a 4. Usado no selo "Q4 Operacional" (N3). O primeiro e o último dia de cada
 * trimestre caem no mesmo trimestre.
 */
export function trimestreDoAno(data: Date): 1 | 2 | 3 | 4 {
  const mes = data.getMonth();
  if (mes < 3) return 1;
  if (mes < 6) return 2;
  if (mes < 9) return 3;
  return 4;
}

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
