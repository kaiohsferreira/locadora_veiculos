/**
 * Tipos da área de compras da plataforma (administrador geral, fatia 3): aluguéis, vendas e visão geral, só consulta.
 * Espelham os contratos plataforma-alugueis, plataforma-vendas e plataforma-visao-geral (v1) e a rota de opções do
 * contrato plataforma-locadoras (v2). Datas: DateTime chega como texto ISO sem fuso ('2026-11-04T14:30:00') e DateOnly
 * como 'yyyy-MM-dd'. As irmãs <nome>Str do servidor não entram aqui: a tela formata a partir do dado bruto.
 * Nenhum campo de pessoa existe nestes tipos de propósito (cliente, funcionário, vendedor, nota fiscal, pagamento).
 */
import type { Pagina } from '@/types/api';

// Situações e estágios (união de texto, iguais aos enums do servidor) ------------------------------------------------

export type SituacaoReserva = 'ATIVA' | 'CONFIRMADA' | 'CANCELADA' | 'CONCLUIDA';
export type SituacaoLocacao = 'EM_ANDAMENTO' | 'FINALIZADA' | 'ATRASADA' | 'CANCELADA';
export type EstagioDocumentacaoVenda = 'PENDENTE' | 'EM_TRANSFERENCIA' | 'CONCLUIDA';
export type FormaPagamentoVenda = 'A_VISTA' | 'FINANCIAMENTO' | 'CONSORCIO';
export type SituacaoPropostaCompra = 'ENVIADA' | 'ACEITA' | 'RECUSADA' | 'CANCELADA';
export type SituacaoVeiculo = 'DISPONIVEL' | 'RESERVADO' | 'LOCADO' | 'MANUTENCAO' | 'VENDIDO' | 'BAIXADO';

// Linhas (base comum) -------------------------------------------------------------------------------------------------

/** Campos de toda linha: a locadora e o modelo. Nenhum dado de cliente ou de funcionário. */
export interface LinhaCompraBase {
  idLocadora: number;
  nomeLocadora: string;
  cidadeLocadora: string;
  ufLocadora: string;
  /** true quando a locadora está desativada (a linha continua na lista, com etiqueta). */
  locadoraDesativada: boolean;
  marcaVeiculo: string;
  modeloVeiculo: string;
}

// Aluguéis: reservas --------------------------------------------------------------------------------------------------

export interface LinhaReserva extends LinhaCompraBase {
  idReserva: number;
  /** Código de exibição, ex.: 'AV-00123'. */
  codigo: string;
  nomeCategoria: string;
  /** DateTime. */
  dataReserva: string;
  /** DateTime. */
  dataRetiradaPrevista: string;
  /** DateTime. */
  dataDevolucaoPrevista: string;
  diarias: number;
  situacao: SituacaoReserva;
  /** Valor de uma reserva (não é soma). */
  valorEstimado: number | null;
}

/** Detalhe da reserva: a linha mais o veículo (com placa, que só aparece aqui) e a locação originada. */
export interface DetalheReserva extends LinhaReserva {
  anoModelo: number;
  cor: string | null;
  placa: string;
  idLocacaoOriginada: number | null;
  situacaoLocacaoOriginada: SituacaoLocacao | null;
}

// Aluguéis: locações --------------------------------------------------------------------------------------------------

export interface LinhaLocacao extends LinhaCompraBase {
  idLocacao: number;
  idReserva: number | null;
  codigoReserva: string | null;
  /** DateTime. */
  dataRetirada: string;
  /** DateTime. */
  dataDevolucaoPrevista: string;
  /** DateTime; nulo enquanto a locação não foi devolvida. */
  dataDevolucaoEfetiva: string | null;
  situacao: SituacaoLocacao;
  valorDiaria: number;
  /** Total de UMA locação (não é soma); nulo enquanto não foi apurado. */
  valorTotal: number | null;
}

export interface DetalheLocacao extends LinhaLocacao {
  anoModelo: number;
  cor: string | null;
  placa: string;
  kmSaida: number;
  kmChegada: number | null;
}

// Vendas de seminovos ---------------------------------------------------------------------------------------------------

export interface LinhaVenda extends LinhaCompraBase {
  idVenda: number;
  anoModelo: number;
  /** DateOnly ('yyyy-MM-dd'). */
  dataVenda: string;
  formaPagamento: FormaPagamentoVenda;
  statusDocumentacao: EstagioDocumentacaoVenda;
  valorVenda: number;
}

export interface DetalheVenda extends LinhaVenda {
  placa: string;
  cor: string | null;
  /** Situação atual do veículo (não é a da venda). */
  statusVeiculo: SituacaoVeiculo;
}

// Propostas de compra ---------------------------------------------------------------------------------------------------

export interface LinhaProposta extends LinhaCompraBase {
  idPropostaCompra: number;
  anoModelo: number;
  /** DateTime (vem da data de criação da proposta). */
  dataProposta: string;
  situacao: SituacaoPropostaCompra;
  /** Valor do veículo (rótulo da tela: "Valor do veículo"). */
  valorVenda: number;
  valorEntrada: number;
  numeroParcelas: number;
  valorParcela: number;
}

export interface DetalheProposta extends LinhaProposta {
  placa: string;
  cor: string | null;
  valorUltimaParcela: number;
  statusVeiculo: SituacaoVeiculo;
}

// Página ------------------------------------------------------------------------------------------------------------------

/** Página das listas de compras. `de` e `ate` são o período APLICADO pelo servidor; nulos = sem limite de data. */
export interface PaginaCompras<T> extends Pagina<T> {
  /** true quando o total passa de 100 (a lista mostra só as 100 mais recentes). */
  limiteAtingido: boolean;
  de: string | null;
  ate: string | null;
}

// Visão geral -----------------------------------------------------------------------------------------------------------

/** Uma contagem por situação (ou estágio). `situacao` é o texto do enum do servidor. */
export interface ContagemCompras<T> {
  situacao: T;
  quantidade: number;
}

/** Bloco "Agora": não depende do período. */
export interface VisaoAgora {
  locadorasAtivas: number;
  locadorasDesativadas: number;
  veiculos: ContagemCompras<SituacaoVeiculo>[];
  reservasEmAndamento: number;
  reservasAtivas: number;
  reservasConfirmadas: number;
  locacoesEmAndamento: number;
  locacoesAtrasadas: number;
  propostasAguardando: number;
}

export interface VisaoLocacoesPeriodo {
  emAndamento: number;
  dasQuaisAtrasadas: number;
  finalizadas: number;
  canceladas: number;
  /** Igual à lista de locações sem situação; as atrasadas não entram de novo. */
  total: number;
}

/** Bloco "No período": cada número é igual ao total da lista que ele abre. */
export interface VisaoPeriodo {
  reservas: ContagemCompras<SituacaoReserva>[];
  reservasTotal: number;
  locacoes: VisaoLocacoesPeriodo;
  vendas: ContagemCompras<EstagioDocumentacaoVenda>[];
  vendasTotal: number;
  propostas: ContagemCompras<SituacaoPropostaCompra>[];
  propostasTotal: number;
}

export interface VisaoGeralCompras {
  /** Período aplicado pelo servidor (sempre preenchido nesta visão). */
  de: string;
  ate: string;
  agora: VisaoAgora;
  noPeriodo: VisaoPeriodo;
}

// Opções de locadoras (filtro "Locadora") -------------------------------------------------------------------------------

export interface OpcaoLocadoraCompras {
  idLocadora: number;
  nomeFantasia: string;
  cidade: string;
  uf: string;
  /** true quando a locadora está desativada (aparece no filtro com a marca de desativada). */
  desativada: boolean;
}

export interface OpcoesLocadorasCompras {
  itens: OpcaoLocadoraCompras[];
  /** true quando há mais locadoras do que o limite (a lista mostra as primeiras, por nome). */
  truncado: boolean;
  limite: number;
}

// Filtros (query da API; `undefined` não é enviado) ---------------------------------------------------------------------

export interface PeriodoCompras {
  /** DateOnly 'yyyy-MM-dd'. */
  de?: string;
  ate?: string;
}

export interface FiltroListaCompras extends PeriodoCompras {
  idLocadora?: number;
  pagina: number;
  tamanhoPagina: number;
}

export interface FiltroReservas extends FiltroListaCompras {
  situacao?: SituacaoReserva;
}

export interface FiltroLocacoes extends FiltroListaCompras {
  situacao?: SituacaoLocacao;
}

export interface FiltroVendas extends FiltroListaCompras {
  estagio?: EstagioDocumentacaoVenda;
  forma?: FormaPagamentoVenda;
}

export interface FiltroPropostas extends FiltroListaCompras {
  situacao?: SituacaoPropostaCompra;
}

export type FiltroVisaoGeral = PeriodoCompras;
