import { ROTULO_STATUS_LOCACAO, ROTULO_STATUS_RESERVA } from '@/types/enums';
import type { SituacaoLocacao, SituacaoReserva } from '@/types/plataformaCompras';
import { juntarPartes } from '@/features/plataforma/compartilhado/apresentacao';

/** Tom da etiqueta de situação da reserva. O texto vem sempre de ROTULO_STATUS_RESERVA. */
export function tomSituacaoReserva(situacao: SituacaoReserva): 'sucesso' | 'pendente' | 'perigo' | 'neutro' {
  switch (situacao) {
    case 'ATIVA':
      return 'sucesso';
    case 'CONFIRMADA':
      return 'pendente';
    case 'CANCELADA':
      return 'perigo';
    case 'CONCLUIDA':
      return 'neutro';
  }
}

/** Tom da etiqueta de situação da locação. A atrasada ganha o tom de alerta. */
export function tomSituacaoLocacao(situacao: SituacaoLocacao): 'sucesso' | 'pendente' | 'perigo' | 'neutro' {
  switch (situacao) {
    case 'EM_ANDAMENTO':
      return 'sucesso';
    case 'ATRASADA':
      return 'perigo';
    case 'FINALIZADA':
      return 'neutro';
    case 'CANCELADA':
      return 'neutro';
  }
}

/** Rótulo da situação da reserva (mapa do sistema, sem apelido). */
export function rotuloSituacaoReserva(situacao: SituacaoReserva): string {
  return ROTULO_STATUS_RESERVA[situacao];
}

/** Rótulo da situação da locação (mapa do sistema). A linha mostra a que o servidor manda, inclusive "Atrasada". */
export function rotuloSituacaoLocacao(situacao: SituacaoLocacao): string {
  return ROTULO_STATUS_LOCACAO[situacao];
}

/** Célula composta da locadora: nome em destaque e, embaixo, cidade/UF. A etiqueta vai na linha de baixo, quando desativada. */
export interface DadosLocadoraCelula {
  nomeLocadora: string;
  cidadeLocadora: string;
  ufLocadora: string;
}

/** Texto da linha de baixo da locadora: cidade e UF (ex.: "Campinas/SP"), sem separador sobrando. */
export function cidadeUfLocadora(dados: DadosLocadoraCelula): string {
  return juntarPartes([dados.cidadeLocadora, dados.ufLocadora], '/');
}

/** Célula composta do veículo: marca e modelo, e embaixo a categoria. Sem placa (a placa é só da gaveta). */
export function linhasVeiculo(marca: string, modelo: string, categoria: string | null): { principal: string; secundaria: string } {
  return { principal: juntarPartes([marca, modelo], ' '), secundaria: categoria ?? '' };
}
