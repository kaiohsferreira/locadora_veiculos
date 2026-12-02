import { describe, expect, it } from 'vitest';
import { limitarPaginaFuncionarios, PAGINA_MAXIMA_FUNCIONARIOS } from './parametros';

describe('limitarPaginaFuncionarios: a página pedida fica entre 1 e o teto da lista', () => {
  it('a página 6 vira a 5 (o teto de 5 páginas)', () => {
    expect(PAGINA_MAXIMA_FUNCIONARIOS).toBe(5);
    expect(limitarPaginaFuncionarios(6)).toBe(5);
  });

  it('zero e número negativo viram a página 1', () => {
    expect(limitarPaginaFuncionarios(0)).toBe(1);
    expect(limitarPaginaFuncionarios(-3)).toBe(1);
  });

  it('valores dentro da faixa passam sem mudar, incluindo as bordas 1 e 5', () => {
    expect(limitarPaginaFuncionarios(1)).toBe(1);
    expect(limitarPaginaFuncionarios(3)).toBe(3);
    expect(limitarPaginaFuncionarios(5)).toBe(5);
  });
});
