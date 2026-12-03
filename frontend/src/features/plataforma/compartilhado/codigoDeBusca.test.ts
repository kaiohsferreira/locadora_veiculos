import { describe, expect, it } from 'vitest';
import { lerCodigoDaBusca } from './codigoDeBusca';

describe('lerCodigoDaBusca com prefixo (reserva)', () => {
  it('aceita AV-00123, av-123 (sem diferenciar caixa), só o número e espaços em volta', () => {
    expect([
      lerCodigoDaBusca('AV-00123', true),
      lerCodigoDaBusca('av-123', true),
      lerCodigoDaBusca('123', true),
      lerCodigoDaBusca('  AV-7  ', true),
    ]).toEqual([123, 123, 123, 7]);
  });

  it('aceita o sinal # inicial, com ou sem espaço, e com o prefixo AV- depois dele (como o servidor)', () => {
    expect([
      lerCodigoDaBusca('#123', true),
      lerCodigoDaBusca('# 123', true),
      lerCodigoDaBusca('#AV-123', true),
      lerCodigoDaBusca('  #  av-45  ', true),
    ]).toEqual([123, 123, 123, 45]);
  });

  it('aceita o maior inteiro do banco (2147483647)', () => {
    expect(lerCodigoDaBusca('2147483647', true)).toBe(2147483647);
  });

  it('recusa 2147483648 (acima do inteiro do banco), com e sem prefixo', () => {
    expect(lerCodigoDaBusca('2147483648', true)).toBeNull();
    expect(lerCodigoDaBusca('AV-2147483648', true)).toBeNull();
  });
});

describe('lerCodigoDaBusca sem prefixo (locação, venda e proposta)', () => {
  it('aceita só o número', () => {
    expect(lerCodigoDaBusca('42', false)).toBe(42);
  });

  it('recusa o prefixo AV- e o sinal # nas abas sem prefixo', () => {
    expect(lerCodigoDaBusca('AV-42', false)).toBeNull();
    expect(lerCodigoDaBusca('#12', false)).toBeNull();
    expect(lerCodigoDaBusca('# 12', false)).toBeNull();
  });
});

describe('lerCodigoDaBusca recusa o que não é código', () => {
  it('zero, negativo, decimal, texto e vazio', () => {
    const recusados = ['0', 'AV-0', '-5', '1.5', 'abc', '', '   ', 'AV-', '#', '##12', '#AV-', '12a'];
    for (const texto of recusados) {
      expect(lerCodigoDaBusca(texto, true), texto).toBeNull();
      expect(lerCodigoDaBusca(texto, false), texto).toBeNull();
    }
  });

  it('recusa letra antes do número, nos dois modos', () => {
    const comLetraAntesDoNumero = ['a12', 'V12', 'AV12', 'av12', 'A-12', 'V-12', 'AX-12', 'VA-12', 'AVV-12', '#a12'];
    for (const texto of comLetraAntesDoNumero) {
      expect(lerCodigoDaBusca(texto, true), texto).toBeNull();
      expect(lerCodigoDaBusca(texto, false), texto).toBeNull();
    }
  });

  it('recusa letra ou espaço no meio do número, nos dois modos', () => {
    const noMeioDoNumero = ['1a2', '12 3'];
    for (const texto of noMeioDoNumero) {
      expect(lerCodigoDaBusca(texto, true), texto).toBeNull();
      expect(lerCodigoDaBusca(texto, false), texto).toBeNull();
    }
  });
});
