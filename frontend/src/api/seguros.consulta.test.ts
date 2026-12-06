import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { listarApolices, montarParametrosApolices } from '@/api/seguros';
import { listarSinistros } from '@/api/sinistros';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));

const getMock = vi.mocked(api.get);

describe('api de seguros com a locadora da equipe da plataforma', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 } });
  });

  it('a query de apólices leva idLocadora só quando a equipe escolheu uma locadora', () => {
    expect(montarParametrosApolices({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false, idLocadora: 4 })).toEqual({
      pagina: 1,
      tamanhoPagina: 20,
      idLocadora: 4,
    });
    expect(Object.keys(montarParametrosApolices({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false }))).toEqual([
      'pagina',
      'tamanhoPagina',
    ]);
  });

  it('"Todas" na equipe (idLocadora null) é só marcador da chave: a query não leva nada', () => {
    expect(montarParametrosApolices({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false, idLocadora: null })).toEqual({
      pagina: 1,
      tamanhoPagina: 20,
    });
  });

  it('listarApolices manda idLocadora na query do GET /api/seguros, sem "idLocadora=" vazio', async () => {
    await listarApolices({ pagina: 2, tamanhoPagina: 10, apenasAVencer: true, idLocadora: 9 });
    expect(getMock).toHaveBeenLastCalledWith('/api/seguros', {
      params: { pagina: 2, tamanhoPagina: 10, apenasAVencer: true, idLocadora: 9 },
    });
  });

  it('listarApolices sem locadora chama exatamente como antes (sem a chave idLocadora)', async () => {
    await listarApolices({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false });
    expect(getMock).toHaveBeenLastCalledWith('/api/seguros', { params: { pagina: 1, tamanhoPagina: 20 } });
    expect(Object.keys(getMock.mock.lastCall?.[1]?.params ?? {})).not.toContain('idLocadora');
  });

  it('listarSinistros manda idLocadora só quando a equipe escolheu uma locadora', async () => {
    await listarSinistros({ pagina: 3, tamanhoPagina: 50, idLocadora: 6 });
    expect(getMock).toHaveBeenLastCalledWith('/api/sinistros', { params: { pagina: 3, tamanhoPagina: 50, idLocadora: 6 } });

    await listarSinistros({ pagina: 1, tamanhoPagina: 10 });
    expect(getMock).toHaveBeenLastCalledWith('/api/sinistros', { params: { pagina: 1, tamanhoPagina: 10 } });
    expect(Object.keys(getMock.mock.lastCall?.[1]?.params ?? {})).not.toContain('idLocadora');
  });
});
