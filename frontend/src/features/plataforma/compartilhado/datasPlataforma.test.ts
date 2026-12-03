import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { VALOR_AUSENTE } from '@/lib/formatters';
import { formatarDataHoraPlataforma, formatarDataPlataforma } from './datasPlataforma';

describe('formatarDataPlataforma: data pura yyyy-MM-dd', () => {
  it('yyyy-MM-dd vira dd/MM/yyyy', () => {
    expect(formatarDataPlataforma('2026-11-03')).toBe('03/11/2026');
    expect(formatarDataPlataforma('2026-01-01')).toBe('01/01/2026');
    expect(formatarDataPlataforma('2026-03-01')).toBe('01/03/2026');
  });

  it('texto fora do formato vira o traço', () => {
    const foraDoFormato = ['2026-11-03T00:00', '2026-11-03T00:00:00Z', '03/11/2026', '2026-1-3', ' 2026-11-03', 'texto', ''];
    for (const texto of foraDoFormato) {
      expect(formatarDataPlataforma(texto), texto).toBe(VALOR_AUSENTE);
    }
  });

  it('ausente (null ou undefined) vira o traço', () => {
    expect(formatarDataPlataforma(null)).toBe(VALOR_AUSENTE);
    expect(formatarDataPlataforma(undefined)).toBe(VALOR_AUSENTE);
  });

  describe('com fuso de São Paulo (UTC-3), onde new Date(texto) voltaria um dia', () => {
    beforeAll(() => {
      vi.stubEnv('TZ', 'America/Sao_Paulo');
    });
    afterAll(() => {
      vi.unstubAllEnvs();
    });

    it('a data pura não volta um dia no fuso negativo', () => {
      expect(new Date('2026-11-03').getDate()).toBe(2);
      expect(formatarDataPlataforma('2026-11-03')).toBe('03/11/2026');
      expect(formatarDataPlataforma('2026-01-01')).toBe('01/01/2026');
      expect(formatarDataPlataforma('2026-03-01')).toBe('01/03/2026');
    });
  });
});

describe('formatarDataHoraPlataforma: data e hora do servidor sem fuso', () => {
  it('yyyy-MM-ddTHH:mm vira dd/MM/yyyy HH:mm', () => {
    expect(formatarDataHoraPlataforma('2026-11-16T14:35')).toBe('16/11/2026 14:35');
  });

  it('com segundos, o segundo sai e a hora não muda', () => {
    expect(formatarDataHoraPlataforma('2026-11-16T14:35:59')).toBe('16/11/2026 14:35');
  });

  it('fração de 0 a 7 dígitos é aceita e não muda a hora', () => {
    expect(formatarDataHoraPlataforma('2026-11-16T14:35:00.1')).toBe('16/11/2026 14:35');
    expect(formatarDataHoraPlataforma('2026-11-16T14:35:00.1234567')).toBe('16/11/2026 14:35');
    expect(formatarDataHoraPlataforma('2026-11-16T14:35:00.')).toBe(VALOR_AUSENTE);
    expect(formatarDataHoraPlataforma('2026-11-16T14:35:00.12345678')).toBe(VALOR_AUSENTE);
  });

  it('meia-noite continua 00:00 no mesmo dia', () => {
    expect(formatarDataHoraPlataforma('2026-01-01T00:00:00')).toBe('01/01/2026 00:00');
  });

  it('texto com fuso ou fora da forma vira o traço, sem passar pelo Date', () => {
    expect(formatarDataHoraPlataforma('2026-11-16T14:35:00Z')).toBe(VALOR_AUSENTE);
    expect(formatarDataHoraPlataforma('2026-11-16T14:35:00-03:00')).toBe(VALOR_AUSENTE);
    expect(formatarDataHoraPlataforma('16/11/2026 14:35')).toBe(VALOR_AUSENTE);
    expect(formatarDataHoraPlataforma('texto')).toBe(VALOR_AUSENTE);
  });

  it('ausente ou vazio vira o traço', () => {
    expect(formatarDataHoraPlataforma(null)).toBe(VALOR_AUSENTE);
    expect(formatarDataHoraPlataforma(undefined)).toBe(VALOR_AUSENTE);
    expect(formatarDataHoraPlataforma('')).toBe(VALOR_AUSENTE);
  });
});
