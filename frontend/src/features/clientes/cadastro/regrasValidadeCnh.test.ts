import { describe, expect, it } from 'vitest';
import { faixaValidadeCnh, linhaValidadeCnh } from './regrasValidadeCnh';

// Referência fixa: 01/12/2026 (hora local).
const HOJE = new Date(2026, 11, 1, 10, 0);

describe('faixaValidadeCnh', () => {
  it('vazia, incompleta, inexistente ou passada não tem selo', () => {
    expect(faixaValidadeCnh('', HOJE)).toBeNull();
    expect(faixaValidadeCnh('2030-1', HOJE)).toBeNull();
    expect(faixaValidadeCnh('2026-02-31', HOJE)).toBeNull();
    expect(faixaValidadeCnh('2026-11-30', HOJE)).toBeNull();
  });

  it('hoje é "vence-hoje"; o dia seguinte já está na faixa de até 1 ano', () => {
    expect(faixaValidadeCnh('2026-12-01', HOJE)).toBe('vence-hoje');
    expect(faixaValidadeCnh('2026-12-02', HOJE)).toBe('ate-1-ano');
  });

  it('o marco de 1 ano cai na faixa de baixo e o dia seguinte na de cima', () => {
    expect(faixaValidadeCnh('2027-12-01', HOJE)).toBe('ate-1-ano');
    expect(faixaValidadeCnh('2027-12-02', HOJE)).toBe('mais-de-1-ano');
  });

  it('o marco de 2 anos cai na faixa de baixo e o dia seguinte na de cima', () => {
    expect(faixaValidadeCnh('2028-12-01', HOJE)).toBe('mais-de-1-ano');
    expect(faixaValidadeCnh('2028-12-02', HOJE)).toBe('mais-de-2-anos');
  });

  it('o marco de 3 anos cai na faixa de baixo e o dia seguinte na de cima', () => {
    expect(faixaValidadeCnh('2029-12-01', HOJE)).toBe('mais-de-2-anos');
    expect(faixaValidadeCnh('2029-12-02', HOJE)).toBe('mais-de-3-anos');
  });

  it('a partir de 29/02, o marco de 1 ano cai em 28/02 e o dia seguinte já é "mais de 1 ano"', () => {
    const bissexto = new Date(2028, 1, 29, 10, 0);
    expect(faixaValidadeCnh('2029-02-28', bissexto)).toBe('ate-1-ano');
    expect(faixaValidadeCnh('2029-03-01', bissexto)).toBe('mais-de-1-ano');
  });

  it('a partir de 29/02, o marco de 2 e o de 3 anos caem em 28/02 (anos de chegada não bissextos); o dia seguinte já é a faixa de cima', () => {
    const bissexto = new Date(2028, 1, 29, 10, 0);
    expect(faixaValidadeCnh('2030-02-28', bissexto)).toBe('mais-de-1-ano');
    expect(faixaValidadeCnh('2030-03-01', bissexto)).toBe('mais-de-2-anos');
    expect(faixaValidadeCnh('2031-02-28', bissexto)).toBe('mais-de-2-anos');
    expect(faixaValidadeCnh('2031-03-01', bissexto)).toBe('mais-de-3-anos');
  });
});

describe('linhaValidadeCnh', () => {
  it('devolve a linha de cada faixa', () => {
    expect(linhaValidadeCnh('vence-hoje')).toBe('Vence hoje.');
    expect(linhaValidadeCnh('ate-1-ano')).toBe('1 ano ou menos até o vencimento');
    expect(linhaValidadeCnh('mais-de-1-ano')).toBe('Mais de 1 ano até o vencimento');
    expect(linhaValidadeCnh('mais-de-2-anos')).toBe('Mais de 2 anos até o vencimento');
    expect(linhaValidadeCnh('mais-de-3-anos')).toBe('Mais de 3 anos até o vencimento');
  });
});
