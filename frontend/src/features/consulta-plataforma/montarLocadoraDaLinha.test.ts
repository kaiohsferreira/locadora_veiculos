import { describe, expect, it } from 'vitest';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import { montarLocadoraDaLinha } from './montarLocadoraDaLinha';

const OPCOES: OpcaoLocadoraConsulta[] = [
  { idLocadora: 1, nomeFantasia: 'Rota Sul Locadora', cidade: 'Campinas', uf: 'SP', desativada: false },
  { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
];

describe('montarLocadoraDaLinha', () => {
  it('com o id nas opções carregadas, o nome vem da linha e cidade, UF e desativada vêm da opção', () => {
    expect(montarLocadoraDaLinha({ idLocadora: 1, nomeLocadora: 'Rota Sul' }, OPCOES)).toEqual({
      nomeFantasia: 'Rota Sul',
      cidade: 'Campinas',
      uf: 'SP',
      desativada: false,
    });
  });

  it('a locadora desativada da opção sai com a marca', () => {
    expect(montarLocadoraDaLinha({ idLocadora: 2, nomeLocadora: 'Velha Frota' }, OPCOES)?.desativada).toBe(true);
  });

  it('linha sem nome usa o nome da opção', () => {
    expect(montarLocadoraDaLinha({ idLocadora: 1, nomeLocadora: null }, OPCOES)).toEqual({
      nomeFantasia: 'Rota Sul Locadora',
      cidade: 'Campinas',
      uf: 'SP',
      desativada: false,
    });
  });

  it('linha com nome em branco também usa o nome da opção', () => {
    expect(montarLocadoraDaLinha({ idLocadora: 1, nomeLocadora: '   ' }, OPCOES)?.nomeFantasia).toBe('Rota Sul Locadora');
  });

  it('id fora das opções carregadas: só o nome da linha, sem cidade, UF nem marca', () => {
    expect(montarLocadoraDaLinha({ idLocadora: 99, nomeLocadora: 'Outra' }, OPCOES)).toEqual({ nomeFantasia: 'Outra' });
  });

  it('sem opções (carregando ou com erro): só o nome da linha', () => {
    expect(montarLocadoraDaLinha({ idLocadora: 1, nomeLocadora: 'Rota Sul' }, undefined)).toEqual({ nomeFantasia: 'Rota Sul' });
  });

  it('sem opções e sem nome na linha: null, a célula fica vazia', () => {
    expect(montarLocadoraDaLinha({ idLocadora: 1, nomeLocadora: null }, undefined)).toBeNull();
  });

  it('sem id e sem nome: null, a célula fica vazia', () => {
    expect(montarLocadoraDaLinha({ idLocadora: null, nomeLocadora: null }, OPCOES)).toBeNull();
    expect(montarLocadoraDaLinha({}, OPCOES)).toBeNull();
  });

  it('sem id, mas com nome na linha: mostra o nome, sem buscar nas opções', () => {
    expect(montarLocadoraDaLinha({ nomeLocadora: 'Rota Sul' }, OPCOES)).toEqual({ nomeFantasia: 'Rota Sul' });
  });
});
