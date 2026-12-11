import { describe, expect, it } from 'vitest';
import { iniciaisLocadora } from './iniciaisLocadora';

describe('iniciaisLocadora', () => {
  it('usa a primeira letra das duas primeiras palavras', () => {
    expect(iniciaisLocadora('Rota Sul Veículos')).toBe('RS');
    expect(iniciaisLocadora('locadora paulista')).toBe('LP');
  });

  it('usa uma letra quando o nome tem uma palavra só', () => {
    expect(iniciaisLocadora('Locadora')).toBe('L');
  });

  it('ignora espaços extras nas pontas e no meio', () => {
    expect(iniciaisLocadora('   Trilha   Certa  ')).toBe('TC');
  });

  it('devolve vazio para um nome vazio', () => {
    expect(iniciaisLocadora('   ')).toBe('');
  });
});
