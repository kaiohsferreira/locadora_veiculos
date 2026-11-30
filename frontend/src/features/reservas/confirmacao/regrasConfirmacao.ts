import type { StatusReserva } from '@/types/enums';

/** Estado da navegação do checkout para a confirmação: o código que o POST devolveu (201). */
export interface EstadoConfirmacaoReserva {
  codigo: string;
}

const FORMATO_CODIGO_RESERVA = /^AV-\d+$/;

/**
 * Código da reserva recebido pelo estado da navegação, ou null quando ausente ou fora do formato AV-n.
 * O estado vem do histórico do navegador, então é lido como dado não confiável.
 */
export function lerCodigoDoEstado(estado: unknown): string | null {
  if (typeof estado !== 'object' || estado === null || !('codigo' in estado)) return null;
  const { codigo } = estado;
  return typeof codigo === 'string' && FORMATO_CODIGO_RESERVA.test(codigo) ? codigo : null;
}

/** Reserva que ainda vale (ATIVA ou CONFIRMADA). Só nela a retirada e a devolução são agendadas. */
export function ehReservaAtiva(status: StatusReserva): boolean {
  return status === 'ATIVA' || status === 'CONFIRMADA';
}

/** Iniciais do nome para o avatar do condutor: primeira letra do primeiro e do último nome ("João Pereira" → "JP"). */
export function iniciaisDoNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '';
  const inicial = partes[0].charAt(0);
  const final = partes.length > 1 ? partes[partes.length - 1].charAt(0) : '';
  return `${inicial}${final}`.toUpperCase();
}
