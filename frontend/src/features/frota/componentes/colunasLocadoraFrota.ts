/** Chave da coluna "Locadora" nas tabelas da frota (só a equipe da plataforma a vê). */
export const CHAVE_COLUNA_LOCADORA_FROTA = 'locadora';

/**
 * Coloca a coluna "Locadora" logo depois da placa (a coluna que identifica o veículo), antes de status e ações. Sem placa
 * entre as colunas, a coluna vai para o início. Não altera as colunas recebidas: quem não é da equipe não chama esta função
 * e fica com as colunas de sempre.
 */
export function inserirColunaDepoisDaPlaca<T extends { chave: string }>(colunas: readonly T[], coluna: T): readonly T[] {
  const posicao = colunas.findIndex((item) => item.chave === 'placa');
  return [...colunas.slice(0, posicao + 1), coluna, ...colunas.slice(posicao + 1)];
}
