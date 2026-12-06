import { describe, expect, it } from 'vitest';
import { chaveIndicadoresFinanceiros, chaveTitulosFinanceiros } from './chavesPainelFinanceiro';

describe('chaves do painel financeiro com a locadora da equipe', () => {
  it('sem locadora (quem não é da equipe), as chaves são as de sempre', () => {
    expect(chaveIndicadoresFinanceiros()).toEqual(['painel-financeiro', 'indicadores']);
    expect(chaveTitulosFinanceiros({ aba: 'TODOS', pagina: 1, tamanhoPagina: 20 })).toEqual([
      'painel-financeiro',
      'titulos',
      { aba: 'TODOS', pagina: 1, tamanhoPagina: 20 },
    ]);
  });

  it('"Todas" (null) e cada locadora têm chaves diferentes, nos indicadores e na tabela', () => {
    expect(chaveIndicadoresFinanceiros(null)).not.toEqual(chaveIndicadoresFinanceiros());
    expect(chaveIndicadoresFinanceiros(null)).not.toEqual(chaveIndicadoresFinanceiros(2));
    expect(chaveIndicadoresFinanceiros(2)).not.toEqual(chaveIndicadoresFinanceiros(3));

    const base = { aba: 'TODOS' as const, pagina: 1, tamanhoPagina: 20 };
    expect(chaveTitulosFinanceiros({ ...base, idLocadora: null })).not.toEqual(chaveTitulosFinanceiros(base));
    expect(chaveTitulosFinanceiros({ ...base, idLocadora: 2 })).not.toEqual(chaveTitulosFinanceiros({ ...base, idLocadora: null }));
  });

  it('a raiz continua sendo a da família, para a baixa invalidar tudo', () => {
    expect(chaveIndicadoresFinanceiros(2)[0]).toBe('painel-financeiro');
    expect(chaveIndicadoresFinanceiros(null)[0]).toBe('painel-financeiro');
  });
});
