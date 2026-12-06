import { describe, expect, it } from 'vitest';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import { idLocacaoParaVerDetalheDevolucao, resumirPainelReservas } from './regrasPainelReservas';

function item(sobrescritas: Partial<ItemPainelOperacional> & Pick<ItemPainelOperacional, 'origem'>): ItemPainelOperacional {
  return {
    idReserva: null,
    idLocacao: null,
    codigoReserva: null,
    dataHora: '30/11/2026 00:00',
    status: 'CONFIRMADA',
    idCliente: 1,
    nomeCliente: 'Cliente',
    idVeiculo: 3,
    placa: 'BRA2E19',
    marca: 'Fiat',
    modelo: 'Argo',
    cpfMascarado: null,
    categoriaVeiculo: 'Grupo B',
    vistoriaPendente: null,
    ...sobrescritas,
  };
}

function resposta(parcial: Partial<RespostaPainelOperacionalHoje>): RespostaPainelOperacionalHoje {
  return {
    data: '2026-11-30',
    dataStr: '30/11/2026',
    retiradas: [],
    devolucoes: [],
    taxaOcupacaoPercentual: 0,
    veiculosLocados: 0,
    totalVeiculos: 0,
    devolucoesConcluidasHoje: 0,
    vistoriasPendentes: 0,
    ...parcial,
  };
}

describe('resumirPainelReservas com os totais da consulta da equipe (painel-operacional v5)', () => {
  it('usa retiradasTotal e devolucoesTotal quando o servidor manda (lista cortada)', () => {
    const resumo = resumirPainelReservas(
      resposta({
        retiradas: [item({ origem: 'RESERVA', idReserva: 1 })],
        devolucoes: [item({ origem: 'LOCACAO', idLocacao: 2 })],
        retiradasTotal: 230,
        devolucoesTotal: 41,
      }),
    );

    expect(resumo.retiradasTotal).toBe(230);
    expect(resumo.devolucoesTotal).toBe(41);
  });

  it('sem os totais (locadora, ou servidor antigo), conta a lista como antes', () => {
    const resumo = resumirPainelReservas(
      resposta({
        retiradas: [item({ origem: 'RESERVA', idReserva: 1 }), item({ origem: 'LOCACAO', idLocacao: 2 })],
        devolucoes: [item({ origem: 'LOCACAO', idLocacao: 3 })],
      }),
    );

    expect(resumo.retiradasTotal).toBe(2);
    expect(resumo.devolucoesTotal).toBe(1);
  });

  it('total zero do servidor vale zero (não cai para a lista)', () => {
    const resumo = resumirPainelReservas(resposta({ retiradas: [item({ origem: 'RESERVA', idReserva: 1 })], retiradasTotal: 0 }));

    expect(resumo.retiradasTotal).toBe(0);
    expect(resumo.progressoRetiradas).toBe(0);
  });
});

describe('idLocacaoParaVerDetalheDevolucao (destino do "Ver detalhe" da devolução, tela 06)', () => {
  it('locação com id leva ao id dela, para quem for, sem depender do cargo', () => {
    expect(idLocacaoParaVerDetalheDevolucao(item({ origem: 'LOCACAO', idLocacao: 60 }))).toBe(60);
  });

  it('reserva e locação sem id não têm link', () => {
    expect(idLocacaoParaVerDetalheDevolucao(item({ origem: 'RESERVA', idReserva: 7 }))).toBeNull();
    expect(idLocacaoParaVerDetalheDevolucao(item({ origem: 'LOCACAO', idLocacao: null }))).toBeNull();
  });
});
