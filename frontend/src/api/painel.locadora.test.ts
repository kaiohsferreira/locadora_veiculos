import { describe, expect, it, vi } from 'vitest';
import { PERIODO_PADRAO_VISAO_GERAL } from '@/types/painel';
import { montarParametrosVisaoGeral } from './painel';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe('montarParametrosVisaoGeral e o idLocadora (equipe da plataforma)', () => {
  it('sem locadora (fora da equipe ou "Todas"): só o período, como antes', () => {
    expect(montarParametrosVisaoGeral(PERIODO_PADRAO_VISAO_GERAL)).toEqual({ periodo: 'TRINTA_DIAS' });
    expect(montarParametrosVisaoGeral(PERIODO_PADRAO_VISAO_GERAL, null)).toEqual({ periodo: 'TRINTA_DIAS' });
    expect(montarParametrosVisaoGeral(PERIODO_PADRAO_VISAO_GERAL, undefined)).not.toHaveProperty('idLocadora');
  });

  it('com a locadora escolhida pela equipe: o período e o idLocadora', () => {
    expect(montarParametrosVisaoGeral('HOJE', 3)).toEqual({ periodo: 'HOJE', idLocadora: 3 });
  });
});
