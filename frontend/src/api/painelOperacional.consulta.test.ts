import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { buscarRetiradasDeHoje } from '@/api/painelOperacional';
import type { RespostaPainelOperacionalHoje } from '@/types/painelOperacional';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));

const getMock = vi.mocked(api.get);

const RESPOSTA: RespostaPainelOperacionalHoje = {
  data: '2026-11-30',
  dataStr: '30/11/2026',
  retiradas: [],
  devolucoes: [],
  taxaOcupacaoPercentual: 0,
  veiculosLocados: 0,
  totalVeiculos: 0,
  devolucoesConcluidasHoje: 0,
  vistoriasPendentes: 0,
};

describe('buscarRetiradasDeHoje com idLocadora (consulta da equipe da plataforma)', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: RESPOSTA });
  });

  it('sem id (ou com nulo, "Todas"): a chamada é a de sempre, com uma só URL e sem parâmetro', async () => {
    await buscarRetiradasDeHoje();
    await buscarRetiradasDeHoje(null);

    expect(getMock).toHaveBeenNthCalledWith(1, '/api/painel-operacional/hoje');
    expect(getMock).toHaveBeenNthCalledWith(2, '/api/painel-operacional/hoje');
  });

  it('com o id: a query leva idLocadora, e nunca fica vazia', async () => {
    await buscarRetiradasDeHoje(2);

    expect(getMock).toHaveBeenCalledWith('/api/painel-operacional/hoje', { params: { idLocadora: 2 } });
  });

  it('repassa os campos de consulta (listasCortadas e os totais) sem apagar nenhum', async () => {
    getMock.mockResolvedValueOnce({
      data: { ...RESPOSTA, listasCortadas: true, retiradasTotal: 230, devolucoesTotal: 41 },
    });

    const dados = await buscarRetiradasDeHoje();

    expect(dados.listasCortadas).toBe(true);
    expect(dados.retiradasTotal).toBe(230);
    expect(dados.devolucoesTotal).toBe(41);
  });
});
