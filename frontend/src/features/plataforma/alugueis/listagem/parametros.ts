import type { SituacaoLocacao, SituacaoReserva } from '@/types/plataformaCompras';

/** Abre a gaveta da reserva (id). */
export const PARAMETRO_RESERVA = 'reserva';
/** Abre a gaveta da locação (id). */
export const PARAMETRO_LOCACAO = 'locacao';

/** Situações do filtro de reservas (o enum do servidor, sem valor de "todas", que é a ausência do parâmetro). */
export const SITUACOES_RESERVA: readonly SituacaoReserva[] = ['ATIVA', 'CONFIRMADA', 'CANCELADA', 'CONCLUIDA'];
/** Situações do filtro de locações: EM_ANDAMENTO inclui as atrasadas; ATRASADA usa a mesma regra da locadora. */
export const SITUACOES_LOCACAO: readonly SituacaoLocacao[] = ['EM_ANDAMENTO', 'ATRASADA', 'FINALIZADA', 'CANCELADA'];
