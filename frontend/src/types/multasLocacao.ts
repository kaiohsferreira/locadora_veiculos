import type { Pagina } from './api';

/** Metadados vêm do gateway; registros legados podem não ter identificação. */
export interface MultaLocacao {
  idCobranca: number;
  idLocacao: number;
  tipo: 'MULTA_TRANSITO';
  identificadorProvedor: string | null;
  provedor: string | null;
  ambiente: string | null;
  simulacao: boolean | null;
  codigoInfracao: string | null;
  dataHoraInfracaoStr: string | null;
  descricao: string;
  valor: number;
  valorStr: string;
  dataLancamentoStr: string;
}

export interface PaginaMultasLocacao extends Pagina<MultaLocacao> {}

export interface ResultadoConsultaMultasLocacao {
  idLocacao: number;
  placa: string;
  inicioStr: string;
  fimStr: string;
  provedor: string;
  ambiente: string;
  simulacao: boolean;
  quantidadeConsultada: number;
  quantidadeLancada: number;
  quantidadeJaLancada: number;
  totalLancado: number;
  totalLancadoStr: string;
}
