import { describe, expect, it } from 'vitest';
import { chaveApolices, chaveTotalApolices } from './chavesSeguros';

describe('chaves do cache de seguros com a locadora da equipe da plataforma', () => {
  it('fora da equipe, as chaves são as de hoje (sem marcador nenhum)', () => {
    expect(chaveTotalApolices(false)).toEqual(['seguros', 'total', false]);
    expect(chaveTotalApolices(true)).toEqual(['seguros', 'total', true]);
    expect(chaveApolices({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false })).toEqual([
      'seguros',
      'lista',
      { pagina: 1, tamanhoPagina: 20, apenasAVencer: false },
    ]);
  });

  it('na equipe, "Todas" (null) e cada locadora têm chaves diferentes', () => {
    const todas = chaveTotalApolices(false, null);
    const locadora = chaveTotalApolices(false, 2);
    expect(todas).toEqual(['seguros', 'total', false, null]);
    expect(locadora).toEqual(['seguros', 'total', false, 2]);
    expect(JSON.stringify(todas)).not.toBe(JSON.stringify(locadora));
    expect(JSON.stringify(chaveApolices({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false, idLocadora: null }))).not.toBe(
      JSON.stringify(chaveApolices({ pagina: 1, tamanhoPagina: 20, apenasAVencer: false })),
    );
  });
});
