import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import {
  buscarResumoManutencao,
  listarAlertasRevisao,
  listarManutencoes,
  montarParametrosListagemManutencoes,
} from '@/api/manutencoes';
import { buscarCustoResultadoFrota, montarParametrosCustoResultadoFrota } from '@/api/custoResultadoFrota';
import type { FiltroManutencao } from '@/types/manutencao';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn() },
}));

const getMock = vi.mocked(api.get);
const FILTRO: FiltroManutencao = { pagina: 1, tamanhoPagina: 20 };

describe('montarParametrosListagemManutencoes com a locadora da equipe', () => {
  it('sem locadora, a query é a de sempre', () => {
    expect(montarParametrosListagemManutencoes(FILTRO)).toEqual({ pagina: 1, tamanhoPagina: 20 });
  });

  it('com locadora numérica, entra como idLocadora', () => {
    expect(montarParametrosListagemManutencoes(FILTRO, 2)).toEqual({ pagina: 1, tamanhoPagina: 20, idLocadora: 2 });
  });
});

describe('chamadas com idLocadora (equipe da plataforma)', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: {} } as never);
  });

  it('listarManutencoes sem locadora chama como antes', async () => {
    await listarManutencoes(FILTRO);

    expect(getMock).toHaveBeenCalledWith('/api/manutencoes', { params: { pagina: 1, tamanhoPagina: 20 } });
  });

  it('listarManutencoes com locadora manda idLocadora na query', async () => {
    await listarManutencoes(FILTRO, 3);

    expect(getMock).toHaveBeenCalledWith('/api/manutencoes', { params: { pagina: 1, tamanhoPagina: 20, idLocadora: 3 } });
  });

  it('o resumo sem locadora não manda parâmetro; com locadora manda idLocadora', async () => {
    await buscarResumoManutencao();
    await buscarResumoManutencao(3);

    expect(getMock.mock.calls[0]).toEqual(['/api/manutencoes/resumo']);
    expect(getMock).toHaveBeenNthCalledWith(2, '/api/manutencoes/resumo', { params: { idLocadora: 3 } });
  });

  it('os alertas sem locadora chamam só a rota; com locadora mandam idLocadora', async () => {
    await listarAlertasRevisao();
    await listarAlertasRevisao(3);

    expect(getMock.mock.calls[0]).toEqual(['/api/manutencoes/alertas']);
    expect(getMock).toHaveBeenNthCalledWith(2, '/api/manutencoes/alertas', { params: { idLocadora: 3 } });
  });
});

describe('custo e resultado com a locadora da equipe', () => {
  it('sem período e sem locadora não há parâmetro (como antes)', () => {
    expect(montarParametrosCustoResultadoFrota(undefined)).toBeUndefined();
  });

  it('só a locadora: manda idLocadora como texto, sem de nem ate', () => {
    expect(montarParametrosCustoResultadoFrota(undefined, 2)).toEqual({ idLocadora: '2' });
  });

  it('período e locadora juntos', () => {
    expect(montarParametrosCustoResultadoFrota({ de: '2026-11-01', ate: '2026-11-30' }, 2)).toEqual({
      de: '2026-11-01',
      ate: '2026-11-30',
      idLocadora: '2',
    });
  });

  it('a chamada com locadora leva o parâmetro na query', async () => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: {} } as never);

    await buscarCustoResultadoFrota(undefined, 2);

    expect(getMock).toHaveBeenCalledWith('/api/painel/custo-resultado-frota', { params: { idLocadora: '2' } });
  });
});
