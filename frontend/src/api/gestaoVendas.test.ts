import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { buscarResumoNegociacoes, listarNegociacoes, montarParametrosNegociacoes } from '@/api/gestaoVendas';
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

describe('locadora na visão da equipe da plataforma (consulta)', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: RESPOSTA });
  });

  it('sem idLocadora, a query não leva o parâmetro (nem vazio)', () => {
    expect(montarParametrosNegociacoes({ pagina: 1, tamanhoPagina: 20 })).not.toHaveProperty('idLocadora');
  });

  it('com idLocadora, a query leva o id', () => {
    expect(montarParametrosNegociacoes({ pagina: 1, tamanhoPagina: 20, etapa: 'PROPOSTA_ENVIADA' }, 7)).toEqual({
      pagina: 1,
      tamanhoPagina: 20,
      etapa: 'PROPOSTA_ENVIADA',
      idLocadora: 7,
    });
  });

  it('listarNegociacoes sem locadora chama exatamente como antes', async () => {
    await listarNegociacoes({ pagina: 2, tamanhoPagina: 10 });

    expect(getMock).toHaveBeenCalledWith('/api/vendas/negociacoes', { params: { pagina: 2, tamanhoPagina: 10 } });
  });

  it('listarNegociacoes com locadora manda idLocadora na query', async () => {
    await listarNegociacoes({ pagina: 1, tamanhoPagina: 20 }, 3);

    expect(getMock).toHaveBeenCalledWith('/api/vendas/negociacoes', { params: { pagina: 1, tamanhoPagina: 20, idLocadora: 3 } });
  });

  it('buscarResumoNegociacoes sem locadora chama só com a URL', async () => {
    getMock.mockResolvedValueOnce({ data: { propostasEmAberto: 1 } });

    await buscarResumoNegociacoes();

    expect(getMock).toHaveBeenCalledWith('/api/vendas/negociacoes/resumo');
  });

  it('buscarResumoNegociacoes com locadora manda idLocadora na query', async () => {
    getMock.mockResolvedValueOnce({ data: { propostasEmAberto: 1 } });

    await buscarResumoNegociacoes(5);

    expect(getMock).toHaveBeenCalledWith('/api/vendas/negociacoes/resumo', { params: { idLocadora: 5 } });
  });

  it('buscarResumoNegociacoes devolve as contagens das abas como vieram, com e sem o campo', async () => {
    const comContagens = { propostasEmAberto: 4, quantidadeTodas: 9, quantidadePropostaEnviada: 4, quantidadeConcluida: 0 };
    getMock.mockResolvedValueOnce({ data: comContagens });
    await expect(buscarResumoNegociacoes()).resolves.toEqual(comContagens);

    getMock.mockResolvedValueOnce({ data: { propostasEmAberto: 4 } });
    const antigo = await buscarResumoNegociacoes();
    expect(antigo).toEqual({ propostasEmAberto: 4 });
    expect(antigo).not.toHaveProperty('quantidadeTodas');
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
