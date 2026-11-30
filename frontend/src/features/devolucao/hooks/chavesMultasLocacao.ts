/** Cache próprio: a consulta não altera apuração, pagamentos ou fechamento. */
export const chaveMultasLocacao = (id: number) => ['multas-locacao', id] as const;
