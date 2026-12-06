import { describe, expect, it } from 'vitest';
import { escreverFiltrosSeguros, montarFiltroApolices, type EstadoFiltrosSeguros } from './enderecoSeguros';

const BASE: EstadoFiltrosSeguros = { pagina: 1, tamanhoPagina: 20, apenasAVencer: false, veiculo: null };

describe('endereço e filtro da tela de seguros com a locadora da equipe da plataforma', () => {
  it('a locadora escolhida vai ao endereço como locadora=ID, junto dos outros filtros', () => {
    const endereco = escreverFiltrosSeguros({ ...BASE, idLocadora: 3, apenasAVencer: true, pagina: 2 }).toString();

    expect(endereco).toContain('locadora=3');
    expect(endereco).toContain('aVencer=1');
    expect(endereco).toContain('pagina=2');
  });

  it('sem locadora (Todas, ou fora da equipe), o endereço fica como era antes', () => {
    expect(escreverFiltrosSeguros({ ...BASE, idLocadora: null }).toString()).toBe('');
    expect(escreverFiltrosSeguros(BASE).toString()).toBe('');
  });

  it('o filtro da API leva idLocadora na chave; "Todas" na equipe (null) fica como marcador, e fora da equipe a chave é a de sempre', () => {
    expect(montarFiltroApolices({ ...BASE, idLocadora: 8 })).toEqual({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false, idLocadora: 8 });
    expect(montarFiltroApolices({ ...BASE, idLocadora: null })).toEqual({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false, idLocadora: null });
    expect(Object.keys(montarFiltroApolices(BASE))).toEqual(['pagina', 'tamanhoPagina', 'apenasAVencer']);
  });
});
