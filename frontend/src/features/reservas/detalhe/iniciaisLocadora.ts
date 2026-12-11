/**
 * Iniciais do círculo da locadora (Veiculo.html): primeira letra de cada uma das duas primeiras palavras do nome fantasia,
 * em maiúsculas. Só apresentação: o nome vem da API. Ex.: "Rota Sul Veículos" vira "RS"; "Locadora" vira "L".
 */
export function iniciaisLocadora(nomeFantasia: string): string {
  return nomeFantasia
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((palavra) => palavra.charAt(0))
    .join('')
    .toLocaleUpperCase('pt-BR');
}
