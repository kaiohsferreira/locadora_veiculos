/**
 * Painel operacional de hoje (GET /api/painel-operacional/hoje; contrato painel-operacional v4, bloco
 * lote4_tela_15_campos_30_11_2026). A página de entrada da retirada usa só `retiradas`; `devolucoes` existe na resposta e
 * a tela 15 a lê. Os campos de v4 são aditivos. A API (api/painelOperacional.ts) normaliza a ausência de um servidor
 * anterior: CPF e vistoria viram null, categoria vira texto vazio e as contagens e a taxa viram zero. A tela nunca recebe
 * `undefined` nesses campos.
 */
export type OrigemPainelOperacional = 'RESERVA' | 'LOCACAO';

export interface ItemPainelOperacional {
  origem: OrigemPainelOperacional;
  /** Só na origem RESERVA. */
  idReserva: number | null;
  /** Só na origem LOCACAO. */
  idLocacao: number | null;
  /** Código AV- pronto do servidor (reserva de origem; nulo só em locação gravada sem reserva). */
  codigoReserva: string | null;
  /** Data e hora no formato do servidor, dd/MM/yyyy HH:mm (contrato painel-operacional, StaticMethods.FormateDateTimeToPTBR). Na origem RESERVA vem 00:00 (a reserva só guarda a data). Ler com interpretarDataHoraServidor. */
  dataHora: string;
  status: string;
  idCliente: number;
  nomeCliente: string;
  /** CPF já mascarado pelo servidor (NNN.***.***-NN). Nulo quando o CPF do cliente não tem 11 dígitos. O CPF inteiro nunca chega. */
  cpfMascarado: string | null;
  idVeiculo: number;
  placa: string;
  marca: string;
  modelo: string;
  /** Categoria do veículo (nome), v4. Nunca nulo. */
  categoriaVeiculo: string;
  /**
   * v4: só na origem LOCACAO. `true` quando a locação não tem vistoria de entrada (a feita na retirada); `false` quando
   * tem. Nulo na origem RESERVA. O mesmo valor nas duas listas.
   */
  vistoriaPendente: boolean | null;
  /**
   * Consulta da plataforma (painel-operacional v5): locadora do item. Só vem na visão da equipe; para as locadoras o
   * servidor não manda o campo, e a tela trata a ausência como nula.
   */
  idLocadora?: number | null;
  /** Consulta da plataforma (painel-operacional v5): nome fantasia da locadora do item. Só na visão da equipe. */
  nomeLocadora?: string | null;
}

export interface RespostaPainelOperacionalHoje {
  /** Data do dia em yyyy-MM-dd. */
  data: string;
  dataStr: string;
  retiradas: ItemPainelOperacional[];
  devolucoes: ItemPainelOperacional[];
  /** v4: veículos locados ÷ veículos em operação, em porcentagem com 1 casa. Nunca nulo (0 sem veículo em operação). */
  taxaOcupacaoPercentual: number;
  /** v4: veículos da locadora com status LOCADO. */
  veiculosLocados: number;
  /** v4: veículos em operação (todos os status menos VENDIDO e BAIXADO). Denominador da taxa. */
  totalVeiculos: number;
  /** v4: locações finalizadas hoje (o que aconteceu hoje; não é subconjunto de `devolucoes`). */
  devolucoesConcluidasHoje: number;
  /** v4: locações em aberto com retirada hoje e sem vistoria de entrada. */
  vistoriasPendentes: number;
  /**
   * Consulta da plataforma (painel-operacional v5): `true` quando alguma lista chegou aos 200 itens e foi cortada. Só vem
   * na visão da equipe; fora dela, o campo não existe.
   */
  listasCortadas?: boolean | null;
  /** Consulta da plataforma (painel-operacional v5): total de itens de retiradas antes do corte em 200. Só na visão da equipe. */
  retiradasTotal?: number | null;
  /** Consulta da plataforma (painel-operacional v5): total de itens de devoluções antes do corte em 200. Só na visão da equipe. */
  devolucoesTotal?: number | null;
}
