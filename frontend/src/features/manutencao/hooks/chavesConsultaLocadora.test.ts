import { describe, expect, it } from 'vitest';
import {
  chaveAlertasRevisao,
  chaveFamiliaManutencao,
  chaveListagemManutencoes,
  chaveResumoManutencao,
} from './chavesManutencao';
import { chaveContagemOrdensPorTipo, chaveCustoResultadoFrota } from './chavesCustoResultado';

const FILTRO = { pagina: 1, tamanhoPagina: 20 };
const PERIODO = { de: '2026-11-01', ate: '2026-11-30' };

describe('chaves com a locadora da equipe: fora da equipe, iguais às de antes', () => {
  it('sem locadora, cada chave é a mesma de sempre', () => {
    expect(chaveListagemManutencoes(FILTRO)).toEqual(['manutencoes', 'lista', FILTRO]);
    expect(chaveResumoManutencao()).toEqual(['manutencoes', 'resumo']);
    expect(chaveAlertasRevisao()).toEqual(['manutencoes', 'alertas']);
    expect(chaveCustoResultadoFrota(PERIODO)).toEqual(['manutencoes', 'custo-resultado', { de: PERIODO.de, ate: PERIODO.ate }]);
    expect(chaveContagemOrdensPorTipo('PREVENTIVA', '')).toEqual([
      'manutencoes',
      'contagem-por-tipo',
      { tipo: 'PREVENTIVA', busca: '' },
    ]);
    expect(chaveFamiliaManutencao()).toEqual(['manutencoes']);
  });
});

describe('chaves com a locadora da equipe: "Todas" (null) e cada locadora não dividem cache', () => {
  it('a listagem separa "Todas" de cada locadora', () => {
    const todas = chaveListagemManutencoes(FILTRO, null);
    const alfa = chaveListagemManutencoes(FILTRO, 1);
    expect(todas).not.toEqual(chaveListagemManutencoes(FILTRO));
    expect(todas).not.toEqual(alfa);
    expect(alfa).not.toEqual(chaveListagemManutencoes(FILTRO, 2));
  });

  it('resumo e alertas separam "Todas" de cada locadora', () => {
    expect(chaveResumoManutencao(null)).not.toEqual(chaveResumoManutencao(1));
    expect(chaveAlertasRevisao(null)).not.toEqual(chaveAlertasRevisao(1));
    expect(chaveAlertasRevisao(1)).toEqual(['manutencoes', 'alertas', { idLocadora: 1 }]);
  });

  it('custo e contagens separam "Todas" de cada locadora', () => {
    expect(chaveCustoResultadoFrota(PERIODO, null)).not.toEqual(chaveCustoResultadoFrota(PERIODO));
    expect(chaveCustoResultadoFrota(PERIODO, 2)).not.toEqual(chaveCustoResultadoFrota(PERIODO, null));
    expect(chaveContagemOrdensPorTipo('CORRETIVA', 'bra', 2)).not.toEqual(chaveContagemOrdensPorTipo('CORRETIVA', 'bra'));
  });

  it('a família continua sendo a raiz que a invalidação atinge', () => {
    expect(chaveListagemManutencoes(FILTRO, 1)[0]).toBe('manutencoes');
    expect(chaveCustoResultadoFrota(PERIODO, 1)[0]).toBe('manutencoes');
  });
});
