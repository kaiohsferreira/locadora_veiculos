import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import {
  buscarVerificacaoCliente,
  listarDocumentosVerificacao,
  listarFilaVerificacao,
  montarParametrosFilaVerificacao,
} from '@/api/verificacaoCadastros';

// Visão da equipe da plataforma: o idLocadora só vai na query quando existe. Fora da equipe, as chamadas são as de sempre.
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), patch: vi.fn() },
}));

const getMock = vi.mocked(api.get);

describe('montarParametrosFilaVerificacao: idLocadora da equipe', () => {
  it('sem idLocadora (fora da equipe), a query fica como era', () => {
    expect(montarParametrosFilaVerificacao({ pagina: 1, tamanhoPagina: 10 })).toEqual({ pagina: 1, tamanhoPagina: 10 });
  });

  it('idLocadora nulo ("Todas") nunca vai para a query', () => {
    expect(montarParametrosFilaVerificacao({ pagina: 1, tamanhoPagina: 10, idLocadora: null })).not.toHaveProperty('idLocadora');
  });

  it('idLocadora número vai na query', () => {
    expect(montarParametrosFilaVerificacao({ pagina: 2, tamanhoPagina: 10, idLocadora: 3 })).toEqual({
      pagina: 2,
      tamanhoPagina: 10,
      idLocadora: 3,
    });
  });
});

describe('listarFilaVerificacao', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 } });
  });

  it('fora da equipe: mesma URL e mesmos parâmetros de hoje, sem idLocadora', async () => {
    await listarFilaVerificacao({ pagina: 1, tamanhoPagina: 10 });

    expect(getMock.mock.calls[0][0]).toBe('/api/clientes/verificacoes');
    expect(getMock.mock.calls[0][1]).toEqual({ params: { pagina: 1, tamanhoPagina: 10 } });
  });

  it('equipe com "Todas": não manda idLocadora', async () => {
    await listarFilaVerificacao({ pagina: 1, tamanhoPagina: 10, idLocadora: null });

    expect(getMock.mock.calls[0][1]).toEqual({ params: { pagina: 1, tamanhoPagina: 10 } });
  });

  it('equipe com uma locadora: manda o idLocadora junto com a busca e o status', async () => {
    await listarFilaVerificacao({ pagina: 1, tamanhoPagina: 10, status: 'PENDENTE', busca: 'ana', idLocadora: 2 });

    expect(getMock.mock.calls[0][1]).toEqual({
      params: { pagina: 1, tamanhoPagina: 10, status: 'PENDENTE', busca: 'ana', idLocadora: 2 },
    });
  });
});

describe('buscarVerificacaoCliente (detalhe)', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: { idCliente: 7 } });
  });

  it('fora da equipe: uma só chamada, sem configuração, igual à de hoje', async () => {
    await buscarVerificacaoCliente(7);

    expect(getMock.mock.calls[0]).toEqual(['/api/clientes/7/verificacao']);
  });

  it('equipe: manda o idLocadora da linha aberta (o servidor exige o par cliente x locadora)', async () => {
    await buscarVerificacaoCliente(7, 2);

    expect(getMock.mock.calls[0]).toEqual(['/api/clientes/7/verificacao', { params: { idLocadora: 2 } }]);
  });
});

describe('listarDocumentosVerificacao (documentos)', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: [] });
  });

  it('fora da equipe: uma só chamada, sem configuração, igual à de hoje', async () => {
    await listarDocumentosVerificacao(7);

    expect(getMock.mock.calls[0]).toEqual(['/api/clientes/7/verificacao/documentos']);
  });

  it('equipe: manda o idLocadora da linha aberta', async () => {
    await listarDocumentosVerificacao(7, 2);

    expect(getMock.mock.calls[0]).toEqual(['/api/clientes/7/verificacao/documentos', { params: { idLocadora: 2 } }]);
  });
});
