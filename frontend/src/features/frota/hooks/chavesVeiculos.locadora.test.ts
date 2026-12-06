import { describe, expect, it } from 'vitest';
import type { FiltroListagemVeiculos } from '@/types/veiculos';
import { chaveListagemVeiculos } from './chavesVeiculos';

const FILTRO: FiltroListagemVeiculos = { pagina: 1, tamanhoPagina: 10 };

describe('chaveListagemVeiculos com a locadora da equipe', () => {
  it('fora da equipe (sem marcador): a chave é igual à de antes, sem objeto no fim', () => {
    expect(chaveListagemVeiculos(FILTRO)).toEqual(['veiculos', 'lista', FILTRO]);
    expect(chaveListagemVeiculos(FILTRO, undefined)).toEqual(['veiculos', 'lista', FILTRO]);
    expect(chaveListagemVeiculos(FILTRO)).toHaveLength(3);
  });

  it('equipe com uma locadora escolhida: a chave leva o id da locadora', () => {
    expect(chaveListagemVeiculos(FILTRO, 3)).toEqual(['veiculos', 'lista', FILTRO, { idLocadora: 3 }]);
  });

  it('equipe em "Todas" (marcador null): chave própria, diferente da de fora da equipe', () => {
    expect(chaveListagemVeiculos(FILTRO, null)).toEqual(['veiculos', 'lista', FILTRO, { idLocadora: null }]);
    expect(JSON.stringify(chaveListagemVeiculos(FILTRO, null))).not.toBe(JSON.stringify(chaveListagemVeiculos(FILTRO)));
  });

  it('locadoras diferentes geram chaves diferentes (não reaproveitam o cache uma da outra)', () => {
    expect(JSON.stringify(chaveListagemVeiculos(FILTRO, 3))).not.toBe(JSON.stringify(chaveListagemVeiculos(FILTRO, 4)));
  });
});
