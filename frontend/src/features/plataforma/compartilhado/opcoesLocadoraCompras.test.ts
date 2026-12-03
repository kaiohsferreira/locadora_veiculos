import { describe, expect, it } from 'vitest';
import { mensagemComprasLocadoraForaDaLista } from '@/lib/mensagens';
import type { OpcaoLocadoraCompras } from '@/types/plataformaCompras';
import { opcaoLocadoraForaDaLista, opcoesDoFiltroLocadora } from './opcoesLocadoraCompras';

const OPCOES: OpcaoLocadoraCompras[] = [
  { idLocadora: 1, nomeFantasia: 'Atlas Locadora', cidade: 'Campinas', uf: 'SP', desativada: false },
  { idLocadora: 2, nomeFantasia: 'Sul Veículos', cidade: 'Curitiba', uf: 'PR', desativada: true },
];

describe('texto da opção extra do filtro de locadora', () => {
  it('é "Locadora nº {id}" com o número exato', () => {
    expect(mensagemComprasLocadoraForaDaLista(999)).toBe('Locadora nº 999');
  });
});

describe('opcaoLocadoraForaDaLista', () => {
  it('id fora da lista, com opções carregadas, vira a opção extra', () => {
    expect(opcaoLocadoraForaDaLista(OPCOES, 999, false)).toEqual({ valor: '999', rotulo: 'Locadora nº 999' });
  });

  it('id que está na lista (ativa ou desativada) não ganha opção extra', () => {
    expect(opcaoLocadoraForaDaLista(OPCOES, 1, false)).toBeUndefined();
    expect(opcaoLocadoraForaDaLista(OPCOES, 2, false)).toBeUndefined();
  });

  it('sem locadora no endereço não ganha opção extra', () => {
    expect(opcaoLocadoraForaDaLista(OPCOES, undefined, false)).toBeUndefined();
  });

  it('enquanto as opções carregam, não há opção extra', () => {
    expect(opcaoLocadoraForaDaLista([], 999, true)).toBeUndefined();
  });

  it('com erro na carga (lista vazia, sem carregamento), o id do endereço ganha a opção extra', () => {
    expect(opcaoLocadoraForaDaLista([], 999, false)).toEqual({ valor: '999', rotulo: 'Locadora nº 999' });
  });
});

describe('opcoesDoFiltroLocadora', () => {
  it('a opção extra vai no fim, depois das locadoras', () => {
    const opcoes = opcoesDoFiltroLocadora(OPCOES, 999, false);
    expect(opcoes.map((opcao) => opcao.valor)).toEqual(['1', '2', '999']);
    expect(opcoes[2]?.rotulo).toBe('Locadora nº 999');
  });

  it('enquanto carrega, ou com o id na lista, a lista segue sem a opção extra', () => {
    expect(opcoesDoFiltroLocadora(OPCOES, 999, true).map((opcao) => opcao.valor)).toEqual(['1', '2']);
    expect(opcoesDoFiltroLocadora(OPCOES, 1, false).map((opcao) => opcao.valor)).toEqual(['1', '2']);
  });
});
