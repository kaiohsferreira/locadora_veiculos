/**
 * Tipos da gestão de vendas e negociações (P6-BE-03 e P6-BE-04, /api/vendas). Quem acessa: ver, VENDEDOR, ADMINISTRADOR e
 * FINANCEIRO; operar, VENDEDOR e ADMINISTRADOR. Os nomes seguem exatamente
 * o retorno da API.
 */
import type { Pagina } from './api';
import type { FotoCapaVeiculo } from './fotosVeiculo';

/** Etapa de uma negociação: proposta enviada ou o estágio da documentação depois da venda. */
export type EtapaNegociacao = 'PROPOSTA_ENVIADA' | 'DOCUMENTACAO_PENDENTE' | 'EM_TRANSFERENCIA' | 'CONCLUIDA';

/** Forma de pagamento da venda (coluna venda.forma_pagamento). */
export type FormaPagamentoVenda = 'A_VISTA' | 'FINANCIAMENTO' | 'CONSORCIO';

/** Estágio da documentação de transferência (coluna venda.status_documentacao). */
export type StatusDocumentacaoVenda = 'PENDENTE' | 'EM_TRANSFERENCIA' | 'CONCLUIDA';

/** Uma linha da gestão de vendas (GET /api/vendas/negociacoes). Os campos da venda são nulos enquanto é só proposta. */
export interface Negociacao {
  idPropostaCompra: number;
  etapa: EtapaNegociacao;
  dataProposta: string;
  dataPropostaStr: string;
  idVeiculo: number;
  placaVeiculo: string;
  marca: string;
  modelo: string;
  anoFabricacao: number;
  anoModelo: number;
  cor: string | null;
  nomeCliente: string;
  /** CPF já mascarado pelo servidor ("123.***.***-09"). */
  cpfClienteMascarado: string;
  valorVenda: number;
  valorVendaStr: string;
  valorEntrada: number;
  valorEntradaStr: string;
  numeroParcelas: number;
  valorParcelaStr: string;
  idVenda: number | null;
  nomeVendedor: string | null;
  formaPagamento: FormaPagamentoVenda | null;
  numeroNotaFiscal: string | null;
  statusDocumentacao: StatusDocumentacaoVenda | null;
  dataVendaStr: string | null;
  /** Foto de capa do veículo (miniatura da linha); nula sem foto ou quando o armazenamento falhou. */
  fotoCapa: FotoCapaVeiculo | null;
  /** Texto do servidor quando a foto não pôde ser carregada (com fotoCapa nula). Nulo nos demais casos. */
  erroFotoCapa: string | null;
  /**
   * Locadora da venda ou proposta. Só vem na visão da equipe da plataforma (contrato venda v4); fora dela, o servidor não
   * manda o campo.
   */
  idLocadora?: number | null;
  nomeLocadora?: string | null;
}

/** Totais dos cartões (GET /api/vendas/negociacoes/resumo). */
export interface ResumoNegociacoes {
  propostasEmAberto: number;
  valorPropostasEmAberto: number;
  valorPropostasEmAbertoStr: string;
  emTransferencia: number;
  vendasNoMes: number;
  /**
   * Veículos à venda da locadora (estoque comercial, N5). Campo novo do servidor: opcional, porque um servidor anterior
   * não o manda. Sem ele, o rodapé da tela não aparece.
   */
  veiculosAVenda?: number;
  /**
   * Contagens das abas (campos novos do servidor, opcionais: um servidor anterior não os manda, e a aba fica só com o nome).
   * Cada uma é o total que a lista devolve com a etapa correspondente; `quantidadeTodas` é a lista sem etapa.
   */
  quantidadeTodas?: number;
  quantidadePropostaEnviada?: number;
  quantidadeDocumentacaoPendente?: number;
  quantidadeEmTransferencia?: number;
  quantidadeConcluida?: number;
}

/** Venda efetivada (retorno do POST e do PATCH de /api/vendas). */
export interface Venda {
  idVenda: number;
  idVeiculo: number;
  placaVeiculo: string;
  marca: string;
  modelo: string;
  idCliente: number;
  nomeCliente: string;
  nomeVendedor: string;
  dataVenda: string;
  dataVendaStr: string;
  valorVenda: number;
  valorVendaStr: string;
  formaPagamento: FormaPagamentoVenda;
  numeroNotaFiscal: string | null;
  statusDocumentacao: StatusDocumentacaoVenda;
}

/** Corpo do POST /api/vendas. */
export interface EfetivacaoVendaRequisicao {
  idPropostaCompra: number;
  formaPagamento: FormaPagamentoVenda;
  numeroNotaFiscal: string | null;
}

/** Filtros da listagem (query de GET /api/vendas/negociacoes). */
export interface FiltroNegociacoes {
  pagina: number;
  tamanhoPagina: number;
  etapa?: EtapaNegociacao;
}

export type RespostaNegociacoes = Pagina<Negociacao>;
