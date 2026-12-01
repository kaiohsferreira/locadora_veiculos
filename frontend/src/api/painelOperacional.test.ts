import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { buscarRetiradasDeHoje } from '@/api/painelOperacional';
import type { RespostaPainelOperacionalHoje } from '@/types/painelOperacional';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));

const getMock = vi.mocked(api.get);

const RESPOSTA: RespostaPainelOperacionalHoje = {
  data: '2026-11-24',
  dataStr: '24/11/2026',
  retiradas: [
    {
      origem: 'RESERVA', idReserva: 31, idLocacao: null, codigoReserva: 'AV-00031', dataHora: '24/11/2026 00:00',
      status: 'CONFIRMADA', idCliente: 5, nomeCliente: 'Ana Souza', idVeiculo: 2, placa: 'ABC1D23', marca: 'Jeep', modelo: 'Renegade', cpfMascarado: null, categoriaVeiculo: 'Grupo B', vistoriaPendente: null,
    },
  ],
  devolucoes: [],
  taxaOcupacaoPercentual: 0,
  veiculosLocados: 0,
  totalVeiculos: 0,
  devolucoesConcluidasHoje: 0,
  vistoriasPendentes: 0,
};

describe('buscarRetiradasDeHoje', () => {
  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: RESPOSTA });
  });

  it('chama o endpoint do painel de hoje, sem parâmetros', async () => {
    await buscarRetiradasDeHoje();

    expect(getMock).toHaveBeenCalledWith('/api/painel-operacional/hoje');
  });

  it('devolve o corpo da resposta sem alterar os campos (codigoReserva inclusive)', async () => {
    const dados = await buscarRetiradasDeHoje();

    expect(dados).toEqual(RESPOSTA);
    expect(dados.retiradas[0]?.codigoReserva).toBe('AV-00031');
  });

  it('servidor sem os campos da v4: a API normaliza (null, zero e texto vazio), e a tela não escreve "undefined" nem "NaN"', async () => {
    const antigo = {
      data: '2026-11-30',
      dataStr: '30/11/2026',
      retiradas: [
        {
          origem: 'LOCACAO', idReserva: null, idLocacao: 7, codigoReserva: 'AV-00007', dataHora: '30/11/2026 10:00',
          status: 'EM_ANDAMENTO', idCliente: 1, nomeCliente: 'Bruno Lima', idVeiculo: 2, placa: 'ABC1D23', marca: 'Fiat', modelo: 'Toro',
        },
      ],
      devolucoes: [],
    };
    getMock.mockResolvedValueOnce({ data: antigo });

    const dados = await buscarRetiradasDeHoje();

    expect(dados.taxaOcupacaoPercentual).toBe(0);
    expect(dados.veiculosLocados).toBe(0);
    expect(dados.totalVeiculos).toBe(0);
    expect(dados.devolucoesConcluidasHoje).toBe(0);
    expect(dados.vistoriasPendentes).toBe(0);
    expect(dados.retiradas[0]?.cpfMascarado).toBeNull();
    expect(dados.retiradas[0]?.categoriaVeiculo).toBe('');
    expect(dados.retiradas[0]?.vistoriaPendente).toBeNull();
  });

  it('servidor com os campos da v4: a API devolve os valores como vieram (zero e CPF preservados)', async () => {
    const nova = {
      ...RESPOSTA,
      taxaOcupacaoPercentual: 81.8,
      veiculosLocados: 9,
      totalVeiculos: 11,
      devolucoesConcluidasHoje: 2,
      vistoriasPendentes: 1,
      retiradas: [{ ...RESPOSTA.retiradas[0], cpfMascarado: '184.***.***-09', categoriaVeiculo: 'SUV', vistoriaPendente: false }],
    };
    getMock.mockResolvedValueOnce({ data: nova });

    const dados = await buscarRetiradasDeHoje();

    expect(dados.taxaOcupacaoPercentual).toBe(81.8);
    expect(dados.devolucoesConcluidasHoje).toBe(2);
    expect(dados.retiradas[0]?.cpfMascarado).toBe('184.***.***-09');
    expect(dados.retiradas[0]?.vistoriaPendente).toBe(false);
  });

  it('servidor sem os campos da v4 nas devoluções: o item antigo também sai normalizado (CPF nulo, categoria vazia, vistoria nula)', async () => {
    const antigo = {
      ...RESPOSTA,
      devolucoes: [
        {
          origem: 'LOCACAO', idReserva: null, idLocacao: 9, codigoReserva: 'AV-00009', dataHora: '24/11/2026 18:00',
          status: 'EM_ANDAMENTO', idCliente: 3, nomeCliente: 'Carla Dias', idVeiculo: 4, placa: 'DEF4G56', marca: 'Fiat', modelo: 'Mobi',
        },
      ],
    };
    getMock.mockResolvedValueOnce({ data: antigo });

    const dados = await buscarRetiradasDeHoje();

    expect(dados.devolucoes[0]?.placa).toBe('DEF4G56');
    expect(dados.devolucoes[0]?.cpfMascarado).toBeNull();
    expect(dados.devolucoes[0]?.categoriaVeiculo).toBe('');
    expect(dados.devolucoes[0]?.vistoriaPendente).toBeNull();
  });

  it('repassa o erro do cliente HTTP sem tratar', async () => {
    const falha = new Error('falha de rede');
    getMock.mockRejectedValueOnce(falha);

    await expect(buscarRetiradasDeHoje()).rejects.toBe(falha);
  });
});
