import { describe, expect, it } from 'vitest';
import { classificarTermoCliente, classificarTermoPessoa } from './classificarTermo';
import {
  FILTROS_FUNCIONARIOS_INICIAIS,
  LINHAS_MAXIMAS_FUNCIONARIOS,
  montarBuscaFuncionarios,
  PAGINA_MAXIMA_FUNCIONARIOS,
  temFiltroFuncionarios,
} from '../listagem/parametros';

describe('classificarTermoPessoa (dica do front; quem decide é o servidor)', () => {
  it.each([
    ['', 'VAZIO'],
    ['   ', 'VAZIO'],
    ['123.456.789-09', 'CPF'],
    ['12345678909', 'CPF'],
    ['123 456 789 09', 'CPF'],
    ['1234567890', 'INVALIDO'],
    ['123/456/789/09', 'INVALIDO'],
    ['123456789012', 'INVALIDO'],
    ['ana@locadora.example', 'EMAIL'],
    ['ana@', 'INVALIDO'],
    ['ana@locadora', 'INVALIDO'],
    ['Ana', 'NOME'],
    ['Ana Lima', 'NOME'],
    ['Al', 'INVALIDO'],
    ['A1', 'INVALIDO'],
    ['Jo3', 'INVALIDO'],
    ['Joa3', 'NOME'],
    ['José', 'NOME'],
    ['ANA@LOCADORA.EXAMPLE', 'EMAIL'],
    ['  ana@locadora.example  ', 'EMAIL'],
    ['  ANA@Locadora.example ', 'EMAIL'],
    ['a'.repeat(60), 'NOME'],
    ['a'.repeat(61), 'NOME'],
  ])('"%s" é %s', (termo, esperado) => {
    expect(classificarTermoPessoa(termo)).toBe(esperado);
  });
});

describe('classificarTermoCliente: a busca de clientes só aceita CPF completo ou e-mail completo', () => {
  it.each([
    ['', 'VAZIO'],
    ['123.456.789-09', 'CPF'],
    ['123 456 789 09', 'CPF'],
    ['12345678909', 'CPF'],
    ['123/456/789/09', 'INVALIDO'],
    ['ana@locadora.example', 'EMAIL'],
    ['Ana', 'INVALIDO'],
    ['Ana Lima', 'INVALIDO'],
    ['José', 'INVALIDO'],
  ])('"%s" é %s', (termo, esperado) => {
    expect(classificarTermoCliente(termo)).toBe(esperado);
  });
});

describe('teto e corpo da busca de funcionários', () => {
  it('5 páginas de 20 = 100 linhas, e o servidor recusa a página 6 (a tela nunca a pede)', () => {
    expect(PAGINA_MAXIMA_FUNCIONARIOS).toBe(5);
    expect(LINHAS_MAXIMAS_FUNCIONARIOS).toBe(100);
  });

  it('lista aberta: sem termo no corpo; filtros viram campos do corpo', () => {
    expect(montarBuscaFuncionarios(1, undefined, FILTROS_FUNCIONARIOS_INICIAIS)).toEqual({ pagina: 1, tamanhoPagina: 20 });
    expect(
      montarBuscaFuncionarios(2, 'Ana', { idLocadora: 3, cargo: 'GESTOR_FROTA', situacao: 'inativos' }),
    ).toEqual({ termo: 'Ana', idLocadora: 3, cargo: 'GESTOR_FROTA', ativo: false, pagina: 2, tamanhoPagina: 20 });
    expect(montarBuscaFuncionarios(1, undefined, { idLocadora: null, cargo: '', situacao: 'ativos' })).toEqual({
      pagina: 1,
      tamanhoPagina: 20,
      ativo: true,
    });
  });

  it('há filtro quando há termo, locadora, cargo ou situação diferente de todos', () => {
    expect(temFiltroFuncionarios(FILTROS_FUNCIONARIOS_INICIAIS, undefined)).toBe(false);
    expect(temFiltroFuncionarios(FILTROS_FUNCIONARIOS_INICIAIS, 'Ana')).toBe(true);
    expect(temFiltroFuncionarios({ ...FILTROS_FUNCIONARIOS_INICIAIS, situacao: 'ativos' }, undefined)).toBe(true);
  });
});
