import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { listarSinistros } from '@/api/sinistros';
import type { RespostaSinistros } from '@/types/sinistros';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const getMock = vi.mocked(api.get);

const RESPOSTA: RespostaSinistros = { itens: [], total: 0, pagina: 2, tamanhoPagina: 20 };

describe('listarSinistros (tela 13, lista de sinistros)', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: RESPOSTA });
  });

  it('envia pagina e tamanhoPagina na query do endpoint', async () => {
    await listarSinistros({ pagina: 2, tamanhoPagina: 20 });

    expect(getMock).toHaveBeenCalledWith('/api/sinistros', { params: { pagina: 2, tamanhoPagina: 20 } });
  });

  it('devolve a página do servidor sem alterar os campos', async () => {
    const pagina = await listarSinistros({ pagina: 2, tamanhoPagina: 20 });

    expect(pagina).toEqual(RESPOSTA);
  });

  it('resposta sem lista (null) vira página vazia com a página e o tamanho pedidos', async () => {
    getMock.mockResolvedValueOnce({ data: null });

    const pagina = await listarSinistros({ pagina: 3, tamanhoPagina: 50 });

    expect(pagina).toEqual({ itens: [], total: 0, pagina: 3, tamanhoPagina: 50 });
  });

  it('resposta que não traz itens como lista vira página vazia, sem quebrar a tela', async () => {
    getMock.mockResolvedValueOnce({ data: { total: 4 } });

    const pagina = await listarSinistros({ pagina: 1, tamanhoPagina: 10 });

    expect(pagina).toEqual({ itens: [], total: 0, pagina: 1, tamanhoPagina: 10 });
  });

  it('repassa o erro do cliente HTTP sem tratar (a tela mostra a mensagem amigável)', async () => {
    const falha = new Error('falha de rede');
    getMock.mockRejectedValueOnce(falha);

    await expect(listarSinistros({ pagina: 1, tamanhoPagina: 10 })).rejects.toBe(falha);
  });
});
