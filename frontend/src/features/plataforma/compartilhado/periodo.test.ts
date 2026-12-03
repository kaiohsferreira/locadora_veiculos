import { describe, expect, it } from 'vitest';
import { MESES_PERIODO_MAXIMO, ultimoDiaDoPeriodo, validarPeriodo } from './periodo';

describe('validarPeriodo: as duas datas ou nenhuma', () => {
  it('sem datas é válido (sem período)', () => {
    expect(validarPeriodo('', '')).toBeNull();
  });

  it('só uma das datas é INCOMPLETO, nos dois lados', () => {
    expect([validarPeriodo('2026-11-01', ''), validarPeriodo('', '2026-11-30')]).toEqual(['INCOMPLETO', 'INCOMPLETO']);
  });
});

describe('validarPeriodo: de <= ate', () => {
  it('de depois de ate é INTERVALO', () => {
    expect(validarPeriodo('2026-11-30', '2026-11-01')).toBe('INTERVALO');
  });

  it('o mesmo dia nas duas pontas é válido', () => {
    expect(validarPeriodo('2026-11-30', '2026-11-30')).toBeNull();
  });
});

describe('validarPeriodo: no máximo 12 meses (ate <= de + 12 meses - 1 dia)', () => {
  it('o limite é 12 meses', () => {
    expect(MESES_PERIODO_MAXIMO).toBe(12);
  });

  it('o último dia do período de 12 meses é válido; um dia a mais é LIMITE', () => {
    expect(validarPeriodo('2026-12-01', '2027-11-30')).toBeNull();
    expect(validarPeriodo('2026-12-01', '2027-12-01')).toBe('LIMITE');
  });

  it('13 meses (com um dia a mais) passa do limite', () => {
    expect(validarPeriodo('2026-01-01', '2027-01-01')).toBe('LIMITE');
  });

  it('fevereiro: de 29 de fevereiro de 2024 vai até 27 de fevereiro de 2025 (o mês de destino tem 28 dias)', () => {
    expect(ultimoDiaDoPeriodo({ ano: 2024, mes: 2, dia: 29 })).toEqual({ ano: 2025, mes: 2, dia: 27 });
    expect(validarPeriodo('2024-02-29', '2025-02-27')).toBeNull();
    expect(validarPeriodo('2024-02-29', '2025-02-28')).toBe('LIMITE');
  });

  it('31 de março de 2023 vai até 30 de março de 2024 (AddMonths(12) cai em 31/03/2024, menos 1 dia)', () => {
    expect(ultimoDiaDoPeriodo({ ano: 2023, mes: 3, dia: 31 })).toEqual({ ano: 2024, mes: 3, dia: 30 });
    expect(validarPeriodo('2023-03-31', '2024-03-30')).toBeNull();
    expect(validarPeriodo('2023-03-31', '2024-03-31')).toBe('LIMITE');
  });
});

describe('validarPeriodo: datas reais e faixa de 2000 a 2099', () => {
  it('data que não existe no calendário é FAIXA (dados inválidos)', () => {
    expect(validarPeriodo('2026-02-30', '2026-03-01')).toBe('FAIXA');
  });

  it('antes de 2000 e depois de 2099 é FAIXA', () => {
    expect([validarPeriodo('1999-12-31', '2000-01-01'), validarPeriodo('2099-12-31', '2100-01-01')]).toEqual([
      'FAIXA',
      'FAIXA',
    ]);
  });

  it('as duas bordas da faixa são válidas', () => {
    expect(validarPeriodo('2000-01-01', '2000-01-01')).toBeNull();
    expect(validarPeriodo('2099-12-31', '2099-12-31')).toBeNull();
  });
});
