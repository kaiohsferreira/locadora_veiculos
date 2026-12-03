/** Maior número aceito como código (inteiro do banco). */
export const CODIGO_MAXIMO_BUSCA = 2147483647;

/** Prefixo do código de reserva, sem diferenciar caixa (AV-00123). */
const REGEX_COM_PREFIXO = /^(?:av-)?(\d+)$/i;
const REGEX_SOMENTE_NUMERO = /^(\d+)$/;
const SINAL_CARDINAL = '#';

/**
 * Lê o código digitado no campo "Abrir ... pelo código". Espelha RegrasReserva.LerCodigoDaBusca do servidor: tira os espaços
 * das pontas, descarta UM '#' inicial e tira os espaços de novo. Com prefixo (reserva) aceita 'AV-00123', 'av-123', '#123',
 * '# 123', '#AV-123' e só o número. Sem prefixo (locação, venda, proposta) aceita só o número. Recusa zero, negativo, decimal,
 * texto e qualquer valor fora de 1 a 2147483647. Devolve null quando não serve. O texto digitado nunca vai para mensagem de
 * erro: quem chama mostra só a frase fixa.
 */
export function lerCodigoDaBusca(texto: string, aceitaPrefixo: boolean): number | null {
  let limpo = texto.trim();
  if (aceitaPrefixo && limpo.startsWith(SINAL_CARDINAL)) {
    limpo = limpo.slice(SINAL_CARDINAL.length).trim();
  }
  const casa = (aceitaPrefixo ? REGEX_COM_PREFIXO : REGEX_SOMENTE_NUMERO).exec(limpo);
  if (casa === null) return null;
  const numero = Number(casa[1]);
  if (!Number.isSafeInteger(numero) || numero < 1 || numero > CODIGO_MAXIMO_BUSCA) return null;
  return numero;
}
