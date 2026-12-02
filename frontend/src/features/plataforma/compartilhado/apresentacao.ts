import { VALOR_AUSENTE } from '@/lib/formatters';

/** Texto que não está vazio depois de aparado (null, vazio e só espaços não contam). */
export function temTexto(valor: string | null | undefined): valor is string {
  return valor !== null && valor !== undefined && valor.trim() !== '';
}

/** Valor de um campo de texto que pode vir vazio; sem valor, o valor ausente. */
export function textoOuAusente(valor: string | null | undefined): string {
  return temTexto(valor) ? valor : VALOR_AUSENTE;
}

/**
 * Data de cadastro para a tabela: só a data quando o texto vem no formato "dd/MM/yyyy HH:mm" (a hora fica na gaveta). Qualquer
 * outro texto aparece como veio.
 */
export function dataSemHora(valor: string): string {
  const casa = /^(\d{2}\/\d{2}\/\d{4})\s\d{2}:\d{2}$/.exec(valor.trim());
  return casa ? casa[1] : valor;
}

/** Junta as partes que têm texto, com o separador. Partes vazias ou ausentes não deixam separador sobrando. */
export function juntarPartes(partes: readonly (string | null | undefined)[], separador = ' · '): string {
  return partes.filter((parte): parte is string => temTexto(parte)).join(separador);
}
