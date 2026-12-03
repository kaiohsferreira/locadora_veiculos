import { VALOR_AUSENTE } from '@/lib/formatters';

const REGEX_DATA_PURA = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * DateOnly ('yyyy-MM-dd') → 'dd/MM/yyyy', cortando o próprio texto. NUNCA `new Date(texto)`: a data pura vira meia-noite
 * UTC e, no Brasil, voltaria um dia. Texto fora do formato (ou ausente) vira o traço de sempre.
 */
export function formatarDataPlataforma(valor: string | null | undefined): string {
  if (valor === null || valor === undefined) return VALOR_AUSENTE;
  const casa = REGEX_DATA_PURA.exec(valor);
  if (casa === null) return VALOR_AUSENTE;
  return `${casa[3]}/${casa[2]}/${casa[1]}`;
}

/**
 * Data e hora do servidor sem fuso: "yyyy-MM-ddTHH:mm", com segundos e fração (de 1 a 7 dígitos) opcionais. A forma é cortada
 * por regex, sem Date: a hora que o servidor mandou é a hora que aparece.
 */
const REGEX_DATA_HORA_SERVIDOR = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,7})?)?$/;

/** "2026-11-16T14:35:00" → "16/11/2026 14:35". Texto fora da forma (ou vazio) → traço, como nas tabelas. */
export function formatarDataHoraPlataforma(valor: string | null | undefined): string {
  if (valor === null || valor === undefined) return VALOR_AUSENTE;
  const partes = REGEX_DATA_HORA_SERVIDOR.exec(valor);
  if (partes === null) return VALOR_AUSENTE;
  const [, ano, mes, dia, hora, minuto] = partes;
  return `${dia}/${mes}/${ano} ${hora}:${minuto}`;
}
