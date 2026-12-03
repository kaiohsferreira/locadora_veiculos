import { describe, expect, it } from 'vitest';
import { lerIdGavetaListagem } from './parametrosListagem';

describe('lerIdGavetaListagem: ids recusados no endereço', () => {
  it('aceita o maior código do banco (2147483647) e um código comum', () => {
    expect(lerIdGavetaListagem('2147483647')).toBe(2147483647);
    expect(lerIdGavetaListagem('12')).toBe(12);
  });

  it.each(['NaN', 'AV', '-1', '0', '2147483648', '', 'AV-00007'])('recusa "%s" (vira null)', (texto) => {
    expect(lerIdGavetaListagem(texto)).toBeNull();
  });

  it('ausente (null) também vira null', () => {
    expect(lerIdGavetaListagem(null)).toBeNull();
  });
});
