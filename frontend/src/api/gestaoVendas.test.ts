import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { listarNegociacoes, montarParametrosNegociacoes } from '@/api/gestaoVendas';
import type { RespostaNegociacoes } from '@/types/gestaoVendas';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const getMock = vi.mocked(api.get);

const RESPOSTA: RespostaNegociacoes = { itens: [], total: 0, pagina: 2, tamanhoPagina: 10 };

describe('montarParametrosNegociacoes', () => {
  it('leva a etapa na query só quando escolhida', () => {
    expect(montarParametrosNegociacoes({ pagina: 1, tamanhoPagina: 20 })).toEqual({ pagina: 1, tamanhoPagina: 20 });
    expect(montarParametrosNegociacoes({ pagina: 2, tamanhoPagina: 10, etapa: 'CONCLUIDA' })).toEqual({
      pagina: 2,
      tamanhoPagina: 10,
      etapa: 'CONCLUIDA',
    });
  });
});

describe('listarNegociacoes (T1 do normalizador da gestão de vendas)', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: RESPOSTA });
  });

  it('chama /api/vendas/negociacoes com a página e o tamanho na query', async () => {
    await listarNegociacoes({ pagina: 2, tamanhoPagina: 10 });

    expect(getMock).toHaveBeenCalledWith('/api/vendas/negociacoes', { params: { pagina: 2, tamanhoPagina: 10 } });
  });

  it('devolve a página do servidor sem alterar os campos', async () => {
    expect(await listarNegociacoes({ pagina: 2, tamanhoPagina: 10 })).toEqual(RESPOSTA);
  });

  it('resposta sem lista vira página vazia com a página e o tamanho pedidos', async () => {
    getMock.mockResolvedValueOnce({ data: undefined });

    expect(await listarNegociacoes({ pagina: 4, tamanhoPagina: 50 })).toEqual({ itens: [], total: 0, pagina: 4, tamanhoPagina: 50 });
  });

  it('total ausente conta os itens recebidos', async () => {
    getMock.mockResolvedValueOnce({ data: { itens: [{ idPropostaCompra: 1 }, { idPropostaCompra: 2 }] } });

    const pagina = await listarNegociacoes({ pagina: 1, tamanhoPagina: 20 });

    expect(pagina.total).toBe(2);
    expect(pagina.pagina).toBe(1);
    expect(pagina.tamanhoPagina).toBe(20);
  });
});
