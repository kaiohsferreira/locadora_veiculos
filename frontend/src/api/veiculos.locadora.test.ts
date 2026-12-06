import { describe, expect, it, vi } from 'vitest';
import { montarParametrosListagemVeiculos } from './veiculos';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe('montarParametrosListagemVeiculos e o idLocadora (equipe da plataforma)', () => {
  it('sem idLocadora (fora da equipe): a query não tem o parâmetro, como antes', () => {
    const parametros = montarParametrosListagemVeiculos({ pagina: 2, tamanhoPagina: 10, busca: '  Argo ' });
    expect(parametros).toEqual({ pagina: 2, tamanhoPagina: 10, busca: 'Argo' });
    expect(parametros).not.toHaveProperty('idLocadora');
  });

  it('com idLocadora (equipe): a query leva o id da locadora escolhida', () => {
    const parametros = montarParametrosListagemVeiculos({ pagina: 1, tamanhoPagina: 10, idLocadora: 3 });
    expect(parametros).toEqual({ pagina: 1, tamanhoPagina: 10, idLocadora: 3 });
  });
});
