import type { Pagina } from '@/types/api';
import type { StatusReserva } from '@/types/enums';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';

/**
 * Situações da lista do cliente (parâmetro `situacao` de GET /api/reservas, contrato reserva).
 * ATIVAS = status ATIVA e CONFIRMADA; HISTORICO = CANCELADA e CONCLUIDA.
 */
export const SITUACOES_RESERVA = ['ATIVAS', 'HISTORICO'] as const;
export type SituacaoReserva = (typeof SITUACOES_RESERVA)[number];

/**
 * Uma reserva do próprio cliente (ReturnReservaVO, contrato reserva). Data e valor vêm com o campo Str ao lado,
 * que é o que a tela exibe. A tela não lê `diarias` do contrato: calcula a partir das datas (calculosReserva).
 */
export interface ReservaCliente {
  idReserva: number;
  /** Código de exibição "AV-" + id com 5 dígitos (ex.: AV-00042). Gerado no back, só para exibição. */
  codigo: string;
  idVeiculo: number;
  /** Momento da criação, ISO 8601 sem fuso (ex.: 2026-11-16T14:22:10). */
  dataReserva: string;
  dataReservaStr: string;
  /** Datas no formato AAAA-MM-DD. */
  dataRetirada: string;
  dataRetiradaStr: string;
  dataDevolucao: string;
  dataDevolucaoStr: string;
  status: StatusReserva;
  /** Valor estimado em reais; null em reservas antigas. */
  valorEstimado: number | null;
  /** Valor em reais formatado pelo back; vazio quando o valor é nulo. */
  valorEstimadoStr: string;
  categoriaNome: string;
  marca: string;
  modelo: string;
  anoModelo: number;
  cor: string | null;
  placa: string;
  locadoraNomeFantasia: string;
  locadoraLogradouro: string;
  locadoraNumero: string;
  locadoraBairro: string;
  locadoraCidade: string;
  locadoraUf: string;
  /** Foto de capa do veículo (contrato veiculo-foto). Nula quando não há foto ou quando o armazenamento falhou. Opcional: respostas antigas não trazem o campo. */
  fotoCapa?: FotoCapaVeiculo | null;
  /** Texto do servidor quando o armazenamento falhou para esta reserva (com fotoCapa nulo). Opcional: respostas antigas não trazem o campo. */
  erroFotoCapa?: string | null;
}

/** Dados consumidos na confirmação, com a duração informada pelo servidor. */
export interface DetalheReservaCliente extends ReservaCliente {
  diarias: number;
}

/** Parâmetros da listagem. `busca` só sai quando há termo depois de aparar. */
export interface FiltroReservas {
  pagina: number;
  tamanhoPagina: number;
  situacao: SituacaoReserva;
  busca?: string;
}

/** Resposta paginada de GET /api/reservas. */
export type RespostaReservas = Pagina<ReservaCliente>;

/** Entrada de POST /api/reservas (CriarReservaVO). Datas no formato AAAA-MM-DD. */
export interface DadosCriacaoReserva {
  idVeiculo: number;
  dataRetirada: string;
  dataDevolucao: string;
}

/** Corpo do 201 (ReturnReservaCriadaVO). A estimativa e o código são gerados pelo servidor. */
export interface ReservaCriada extends DadosCriacaoReserva {
  idReserva: number;
  codigo: string;
  dataRetiradaStr: string;
  dataDevolucaoStr: string;
  diarias: number;
  status: 'ATIVA';
  valorEstimado: number | null;
  valorEstimadoStr: string;
}
