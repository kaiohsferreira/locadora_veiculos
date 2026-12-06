/** Parâmetro da URL com a locadora escolhida: `?locadora=ID`. Fica na URL de cada tela, não passa de uma para outra. */
export const PARAMETRO_LOCADORA_CONSULTA = 'locadora';

/** Maior id de locadora aceito (inteiro de 32 bits, o mesmo limite do servidor). */
const MAIOR_ID_LOCADORA = 2147483647;

/**
 * Id da locadora lido de `?locadora=`. Só inteiro de 1 a 2147483647, sem zero à esquerda. Qualquer outro valor
 * (ausente, vazio, texto, zero, negativo ou acima do limite) vale "Todas as locadoras", ou seja, null.
 */
export function lerIdLocadora(valor: string | null): number | null {
  if (valor === null || !/^[1-9]\d*$/.test(valor)) return null;
  const id = Number(valor);
  return id <= MAIOR_ID_LOCADORA ? id : null;
}

/**
 * Busca da URL depois de trocar a locadora: grava `locadora=ID` (ou tira o parâmetro, para "Todas") e tira `pagina`,
 * para a lista voltar à página 1. Os demais parâmetros ficam como estão.
 */
export function montarBuscaLocadora(busca: URLSearchParams, idLocadora: number | null): URLSearchParams {
  const proxima = new URLSearchParams(busca);
  if (idLocadora === null) proxima.delete(PARAMETRO_LOCADORA_CONSULTA);
  else proxima.set(PARAMETRO_LOCADORA_CONSULTA, String(idLocadora));
  proxima.delete('pagina');
  return proxima;
}
