import { describe, expect, it } from 'vitest';
import { lerIdLocadora, montarBuscaLocadora } from './locadoraDaUrl';

describe('lerIdLocadora: id válido vem do parâmetro, o resto vale "Todas" (null)', () => {
  it.each([
    ['1', 1],
    ['12', 12],
    ['2147483647', 2147483647],
  ])('%s vale %s', (valor, esperado) => {
    expect(lerIdLocadora(valor)).toBe(esperado);
  });

  it('parâmetro ausente vale Todas (null)', () => {
    expect(lerIdLocadora(null)).toBeNull();
  });

  it.each(['', '0', '-1', '007', 'abc', '1.5', '2147483648', '99999999999999999999'])(
    'o valor "%s" vale Todas (null)',
    (valor) => {
      expect(lerIdLocadora(valor)).toBeNull();
    },
  );
});

describe('montarBuscaLocadora: troca a locadora e volta para a página 1', () => {
  it('grava o id e tira a página, mantendo os demais parâmetros', () => {
    const busca = new URLSearchParams('situacao=ATIVA&pagina=3&de=2026-11-01');

    expect(montarBuscaLocadora(busca, 7).toString()).toBe('situacao=ATIVA&de=2026-11-01&locadora=7');
  });

  it('troca um id por outro sem duplicar o parâmetro', () => {
    const busca = new URLSearchParams('locadora=2&pagina=4');

    expect(montarBuscaLocadora(busca, 9).toString()).toBe('locadora=9');
  });

  it('"Todas" (null) tira o parâmetro da locadora e a página', () => {
    const busca = new URLSearchParams('locadora=2&pagina=4&situacao=ATIVA');

    expect(montarBuscaLocadora(busca, null).toString()).toBe('situacao=ATIVA');
  });

  it('não muda a busca original', () => {
    const busca = new URLSearchParams('locadora=2');
    montarBuscaLocadora(busca, 5);

    expect(busca.toString()).toBe('locadora=2');
  });
});
