import { describe, expect, it } from 'vitest';
import { idLocadoraDaUrl } from './parametros';

describe('idLocadoraDaUrl: teto do id da locadora', () => {
  it('aceita o maior inteiro do banco (2147483647)', () => {
    expect(idLocadoraDaUrl('2147483647')).toBe(2147483647);
  });

  it('recusa 2147483648 e 3000000000 (viram null)', () => {
    expect(idLocadoraDaUrl('2147483648')).toBeNull();
    expect(idLocadoraDaUrl('3000000000')).toBeNull();
  });

  it('recusa valores fora da forma decimal de id (zero, negativo, texto, vazio, nulo)', () => {
    expect(idLocadoraDaUrl('0')).toBeNull();
    expect(idLocadoraDaUrl('-1')).toBeNull();
    expect(idLocadoraDaUrl('AV')).toBeNull();
    expect(idLocadoraDaUrl('')).toBeNull();
    expect(idLocadoraDaUrl(null)).toBeNull();
  });

  it('aceita um id comum', () => {
    expect(idLocadoraDaUrl('12')).toBe(12);
  });

  it.each(['007', '01', '00'])('recusa "%s": zero à esquerda não é forma de id (vira null, nenhum pedido de detalhe)', (valor) => {
    expect(idLocadoraDaUrl(valor)).toBeNull();
  });
});
