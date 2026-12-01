import { describe, expect, it } from 'vitest';
import type { CategoriaPlataforma } from '@/types/plataforma';
import { montarRequisicaoCategoria, valoresIniciaisCategoria } from './conversaoCategoria';

const CATEGORIA: CategoriaPlataforma = {
  idCategoria: 4,
  nome: 'SUV',
  descricao: null,
  valorDiariaBase: 180.5,
  valorDiariaBaseStr: 'R$ 180,50',
  ativa: true,
  totalVeiculosAtivos: 3,
};

describe('valoresIniciaisCategoria', () => {
  it('nova categoria: campos vazios', () => {
    expect(valoresIniciaisCategoria()).toEqual({ nome: '', descricao: '', valorDiariaBase: '' });
  });

  it('edição: o nome, a descrição (vazia quando null) e a diária na máscara pt-BR', () => {
    expect(valoresIniciaisCategoria(CATEGORIA)).toEqual({ nome: 'SUV', descricao: '', valorDiariaBase: '180,50' });
  });
});

describe('montarRequisicaoCategoria', () => {
  it('apara nome e descrição, manda a diária como número e a descrição em branco como null', () => {
    expect(
      montarRequisicaoCategoria({ nome: '  Pickup  ', descricao: '   ', valorDiariaBase: '1.500,75' }),
    ).toEqual({ nome: 'Pickup', descricao: null, valorDiariaBase: 1500.75 });
  });

  it('mantém a caixa digitada e a descrição preenchida', () => {
    expect(
      montarRequisicaoCategoria({ nome: 'SEDAN', descricao: ' Confortável ', valorDiariaBase: '90,00' }),
    ).toEqual({ nome: 'SEDAN', descricao: 'Confortável', valorDiariaBase: 90 });
  });
});
