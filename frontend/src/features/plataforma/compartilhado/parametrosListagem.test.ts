import { describe, expect, it } from 'vitest';
import {
  lerEstadoListagem,
  lerIdGavetaListagem,
  lerIdLocadoraListagem,
  lerPaginaListagem,
  lerPeriodoListagem,
  lerSituacaoListagem,
  montarBuscaListagem,
  limitarPaginaListagem,
  temFiltroListagem,
} from './parametrosListagem';

const SITUACOES_DE_TESTE = ['ABERTA', 'FECHADA'] as const;

describe('página do endereço: 1 a 5, o resto cai na página 1', () => {
  it('aceita 1 a 5 e recusa 6, zero, negativo, decimal e texto', () => {
    expect(['1', '3', '5'].map(lerPaginaListagem)).toEqual([1, 3, 5]);
    expect(['6', '0', '-2', '1.5', 'abc', ''].map(lerPaginaListagem)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(lerPaginaListagem(null)).toBe(1);
  });

  it('limitarPaginaListagem prende a página na faixa de 1 a 5', () => {
    expect([0, 1, 5, 6, 99].map(limitarPaginaListagem)).toEqual([1, 1, 5, 5, 5]);
  });
});

describe('locadora, gaveta e situação do endereço (genérico)', () => {
  it('locadora: inteiro maior que zero; resto vira todas as locadoras', () => {
    expect([lerIdLocadoraListagem('7'), lerIdLocadoraListagem('0'), lerIdLocadoraListagem('x'), lerIdLocadoraListagem(null)]).toEqual([
      7,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('locadora: o teto é 2147483647; acima dele vira todas as locadoras', () => {
    expect([lerIdLocadoraListagem('2147483647'), lerIdLocadoraListagem('2147483648'), lerIdLocadoraListagem('3000000000')]).toEqual([
      2147483647,
      undefined,
      undefined,
    ]);
  });

  it('gaveta: de 1 a 2147483647; acima ou com texto não abre', () => {
    expect([lerIdGavetaListagem('12'), lerIdGavetaListagem('2147483647')]).toEqual([12, 2147483647]);
    expect([lerIdGavetaListagem('2147483648'), lerIdGavetaListagem('0'), lerIdGavetaListagem('AV-12')]).toEqual([null, null, null]);
  });

  it('situação: só os valores da lista informada; o resto cai em todas', () => {
    expect(lerSituacaoListagem('ABERTA', SITUACOES_DE_TESTE)).toBe('ABERTA');
    expect(lerSituacaoListagem('OUTRA', SITUACOES_DE_TESTE)).toBeUndefined();
    expect(lerSituacaoListagem(null, SITUACOES_DE_TESTE)).toBeUndefined();
  });
});

describe('período do endereço: o par só vale quando passa na regra do front', () => {
  it('par válido entra; uma só data, data inválida, invertida ou acima de 12 meses cai no padrão (sem datas)', () => {
    expect(lerPeriodoListagem('2026-11-01', '2026-11-30')).toEqual({ de: '2026-11-01', ate: '2026-11-30' });
    expect(lerPeriodoListagem('2026-11-01', null)).toEqual({});
    expect(lerPeriodoListagem('2026-02-30', '2026-03-01')).toEqual({});
    expect(lerPeriodoListagem('2026-11-30', '2026-11-01')).toEqual({});
    expect(lerPeriodoListagem('2026-01-01', '2027-06-01')).toEqual({});
  });
});

describe('estado genérico do endereço e filtro ativo', () => {
  it('sem parâmetros, o estado é o padrão e nenhum filtro está ativo', () => {
    const estado = lerEstadoListagem(new URLSearchParams(''), SITUACOES_DE_TESTE, 'gaveta');
    expect(estado).toEqual({ idLocadora: undefined, situacao: undefined, de: undefined, ate: undefined, pagina: 1, idGaveta: null });
    expect(temFiltroListagem(estado)).toBe(false);
  });

  it('página sozinha não conta como filtro; período sozinho conta', () => {
    expect(temFiltroListagem(lerEstadoListagem(new URLSearchParams('pagina=3'), SITUACOES_DE_TESTE, 'gaveta'))).toBe(false);
    expect(temFiltroListagem(lerEstadoListagem(new URLSearchParams('de=2026-11-01&ate=2026-11-30'), SITUACOES_DE_TESTE, 'gaveta'))).toBe(true);
  });

  it('o parâmetro da gaveta é o que o chamador informa', () => {
    const estado = lerEstadoListagem(new URLSearchParams('abre=9'), SITUACOES_DE_TESTE, 'abre');
    expect(estado.idGaveta).toBe(9);
  });
});

describe('escrita do endereço: só o que difere do padrão', () => {
  it('página 1 e valor vazio saem do endereço; outros parâmetros seguem', () => {
    const atual = new URLSearchParams('locadora=2&pagina=4&situacao=ATIVA');
    const proximo = montarBuscaListagem(atual, { pagina: '1', situacao: undefined, de: undefined });
    expect(proximo.toString()).toBe('locadora=2');
  });

  it('troca de filtro sem mudar a gaveta: o parâmetro da gaveta fica como está', () => {
    const atual = new URLSearchParams('reserva=5');
    expect(montarBuscaListagem(atual, { locadora: '4' }).toString()).toBe('reserva=5&locadora=4');
  });
});
