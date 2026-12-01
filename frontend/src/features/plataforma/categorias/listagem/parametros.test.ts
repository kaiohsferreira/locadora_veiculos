import { describe, expect, it } from 'vitest';
import { montarFiltroCategorias, temFiltroCategorias, TAMANHO_PAGINA_CATEGORIAS } from './parametros';

describe('montarFiltroCategorias', () => {
  it('leva a página, o tamanho fixo e a situação para a consulta', () => {
    expect(montarFiltroCategorias(2, 'ATIVAS')).toEqual({
      pagina: 2,
      tamanhoPagina: TAMANHO_PAGINA_CATEGORIAS,
      situacao: 'ATIVAS',
    });
  });
});

describe('temFiltroCategorias', () => {
  it('só TODAS é a lista sem filtro', () => {
    expect(temFiltroCategorias('TODAS')).toBe(false);
    expect(temFiltroCategorias('ATIVAS')).toBe(true);
    expect(temFiltroCategorias('DESATIVADAS')).toBe(true);
  });
});
