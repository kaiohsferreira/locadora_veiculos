const FORMATADOR_TOTAL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarTotalLocacao(valorDiaria: number, diarias: number): string {
  // A diária cabe em Number (decimal de precisão 10 e escala 2); o total do período pode exceder esse limite.
  const centavosDaDiaria = BigInt(Math.round(valorDiaria * 100));
  const totalEmCentavos = centavosDaDiaria * BigInt(diarias);
  const centavos = (totalEmCentavos % 100n).toString().padStart(2, '0');
  return FORMATADOR_TOTAL.formatToParts(totalEmCentavos / 100n)
    .map((parte) => parte.type === 'fraction' ? centavos : parte.value)
    .join('');
}
