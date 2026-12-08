import { describe, expect, it } from 'vitest';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';
import type { VeiculoAVendaDetalhe } from '@/types/vendas';
import { erroDoDetalhe, fotosDoDetalhe } from './fotosProposta';

function foto(numero: number): FotoCapaVeiculo {
  return { url: `https://arquivo.test/${numero}.jpg`, urlMiniatura: null, expiraEm: '2026-12-07T12:00:00Z' };
}

const BASE: Omit<VeiculoAVendaDetalhe, 'fotos' | 'erroFotos' | 'fotoCapa' | 'erroFotoCapa'> = {
  idVeiculo: 4,
  marca: 'Jeep',
  modelo: 'Renegade',
  anoFabricacao: 2022,
  anoModelo: 2023,
  cor: 'Branco',
  kmAtual: 30000,
  categoriaNome: 'SUV',
  valorVenda: 10000,
  valorVendaStr: 'R$ 10.000,00',
  locadoraNomeFantasia: 'Locadora Um',
  locadoraCidade: 'Campinas',
  locadoraUf: 'SP',
};

describe('fotosDoDetalhe', () => {
  it('com fotos da galeria, usa a galeria inteira, capa primeiro', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: foto(1), erroFotoCapa: null, fotos: [foto(1), foto(2), foto(3)] };

    expect(fotosDoDetalhe(veiculo)).toEqual([foto(1), foto(2), foto(3)]);
  });

  it('sem o campo fotos, mas com fotoCapa, mostra só a capa', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: foto(1), erroFotoCapa: null };

    expect(fotosDoDetalhe(veiculo)).toEqual([foto(1)]);
  });

  it('com fotos vazia e fotoCapa, mostra a capa', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: foto(1), erroFotoCapa: null, fotos: [] };

    expect(fotosDoDetalhe(veiculo)).toEqual([foto(1)]);
  });

  it('sem fotos e sem capa, a lista é vazia', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: null, erroFotoCapa: null, fotos: [] };

    expect(fotosDoDetalhe(veiculo)).toEqual([]);
  });

  it('resposta antiga, sem fotos nem capa, não quebra e devolve vazia', () => {
    const antiga = { ...BASE, fotoCapa: null, erroFotoCapa: null } as VeiculoAVendaDetalhe;

    expect(fotosDoDetalhe(antiga)).toEqual([]);
  });

  it('galeria com erro e fotos vazia, cai na capa mesmo assim', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: foto(1), erroFotoCapa: null, fotos: [], erroFotos: 'Falha.' };

    expect(fotosDoDetalhe(veiculo)).toEqual([foto(1)]);
  });
});

describe('erroDoDetalhe', () => {
  it('com erroFotos, mostra o da galeria, mesmo quando a capa também tem erro', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: null, erroFotoCapa: 'Erro da capa.', erroFotos: 'Erro da galeria.' };

    expect(erroDoDetalhe(veiculo)).toBe('Erro da galeria.');
  });

  it('com erroFotos nulo e erroFotoCapa, mostra o da capa', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: null, erroFotoCapa: 'Erro da capa.', erroFotos: null };

    expect(erroDoDetalhe(veiculo)).toBe('Erro da capa.');
  });

  it('sem erroFotos (campo ausente) e com erroFotoCapa, mostra o da capa', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: null, erroFotoCapa: 'Erro da capa.' };

    expect(erroDoDetalhe(veiculo)).toBe('Erro da capa.');
  });

  it('nos dois campos nulos, devolve nulo', () => {
    const veiculo: VeiculoAVendaDetalhe = { ...BASE, fotoCapa: foto(1), erroFotoCapa: null, erroFotos: null };

    expect(erroDoDetalhe(veiculo)).toBeNull();
  });

  it('resposta antiga, sem os dois campos de erro, devolve nulo e não quebra', () => {
    const antiga = { ...BASE, fotoCapa: foto(1) } as VeiculoAVendaDetalhe;

    expect(erroDoDetalhe(antiga)).toBeNull();
  });
});
