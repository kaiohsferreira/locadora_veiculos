import { describe, expect, it } from 'vitest';
import type { FrotaPorSituacao } from '@/types/painel';
import { contarPilulasFrota } from './cartoesFrota';

/** Os seis status: a frota em operação tem 50 veículos (34 + 9 + 3 + 4); vendido e baixado ficam fora do total. */
const SEIS_STATUS: FrotaPorSituacao[] = [
  { situacao: 'LOCADO', quantidade: 34 },
  { situacao: 'DISPONIVEL', quantidade: 9 },
  { situacao: 'RESERVADO', quantidade: 3 },
  { situacao: 'MANUTENCAO', quantidade: 4 },
  { situacao: 'VENDIDO', quantidade: 1 },
  { situacao: 'BAIXADO', quantidade: 2 },
];

describe('contarPilulasFrota', () => {
  it('pílula "Todos" soma os seis status; cada uma das outras traz o seu status', () => {
    const contagem = contarPilulasFrota(SEIS_STATUS);

    expect(contagem).toEqual({
      '': 53,
      DISPONIVEL: 9,
      RESERVADO: 3,
      LOCADO: 34,
      MANUTENCAO: 4,
      VENDIDO: 1,
      BAIXADO: 2,
    });
  });

  it('um status que não veio na lista conta zero', () => {
    const contagem = contarPilulasFrota([{ situacao: 'LOCADO', quantidade: 5 }]);

    expect(contagem).toMatchObject({ '': 5, LOCADO: 5, RESERVADO: 0, MANUTENCAO: 0 });
  });

  it('sem lista (carregando ou erro): nulo, e a tela mostra o valor ausente', () => {
    expect(contarPilulasFrota(undefined)).toBeNull();
  });

  it('o status repetido soma (a conta não sobrescreve)', () => {
    const contagem = contarPilulasFrota([
      { situacao: 'LOCADO', quantidade: 1 },
      { situacao: 'LOCADO', quantidade: 2 },
    ]);

    expect(contagem?.LOCADO).toBe(3);
    expect(contagem?.['']).toBe(3);
  });
});
