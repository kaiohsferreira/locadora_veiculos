import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { buscarCustoResultadoFrota, montarParametrosCustoResultadoFrota } from '@/api/custoResultadoFrota';
import { RESULTADO_ADMIN } from '@/features/manutencao/custo-resultado/fixturasCustoResultado';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn() },
}));

const getMock = vi.mocked(api.get);

describe('montarParametrosCustoResultadoFrota', () => {
  it('sem período não manda parâmetro: o servidor usa o padrão (dia 1 até hoje)', () => {
    expect(montarParametrosCustoResultadoFrota(undefined)).toBeUndefined();
  });

  it('com período manda de e ate no formato AAAA-MM-DD', () => {
    expect(montarParametrosCustoResultadoFrota({ de: '2026-11-01', ate: '2026-11-30' })).toEqual({
      de: '2026-11-01',
      ate: '2026-11-30',
    });
  });
});

describe('buscarCustoResultadoFrota', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: RESULTADO_ADMIN } as never);
  });

  it('faz GET em /api/painel/custo-resultado-frota sem parâmetros na primeira carga', async () => {
    const dados = await buscarCustoResultadoFrota();

    expect(getMock).toHaveBeenCalledWith('/api/painel/custo-resultado-frota', { params: undefined });
    expect(dados).toEqual(RESULTADO_ADMIN);
  });

  it('manda de e ate como parâmetros quando o período é escolhido', async () => {
    await buscarCustoResultadoFrota({ de: '2026-10-01', ate: '2026-10-31' });

    expect(getMock).toHaveBeenCalledWith('/api/painel/custo-resultado-frota', {
      params: { de: '2026-10-01', ate: '2026-10-31' },
    });
  });
});
