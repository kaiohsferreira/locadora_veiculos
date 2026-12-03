import { describe, expect, it } from 'vitest';
import { ehNumeroDoEndereco, ehPaginaDoEndereco } from './parametrosListagem';

describe('número do endereço: inteiro de 1 a 2147483647, sem zero à esquerda', () => {
  it('vale para 1, 5 e o teto 2147483647', () => {
    expect(['1', '5', '2147483647'].map((texto) => ehNumeroDoEndereco(texto))).toEqual([true, true, true]);
  });

  it('não vale para zero, zero à esquerda, sinal, decimal, notação, espaço, acima do teto e acima de 10 algarismos', () => {
    const recusados = ['0', '007', '05', '-1', '1.0', '1e3', ' 1', '2147483648', '99999999999'];
    expect(recusados.map((texto) => ehNumeroDoEndereco(texto))).toEqual(recusados.map(() => false));
  });
});

describe('página do endereço: a mesma regra, de 1 a 5', () => {
  it('vale para 1 e 5', () => {
    expect(['1', '5'].map((texto) => ehPaginaDoEndereco(texto))).toEqual([true, true]);
  });

  it('não vale para 6, 05, 0 nem zero à esquerda', () => {
    const recusados = ['6', '05', '0', '2147483647'];
    expect(recusados.map((texto) => ehPaginaDoEndereco(texto))).toEqual(recusados.map(() => false));
  });
});
