import { describe, expect, it } from 'vitest';
import { ehCliqueSimples, type EventoCliqueLink } from './cliqueSimples';

const CLIQUE_SIMPLES: EventoCliqueLink = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };

describe('ehCliqueSimples: só o clique principal sem tecla de modificador', () => {
  it('o clique simples é tratado pela tela', () => {
    expect(ehCliqueSimples(CLIQUE_SIMPLES)).toBe(true);
  });

  it.each([
    ['Ctrl', { ctrlKey: true }],
    ['Meta', { metaKey: true }],
    ['Shift', { shiftKey: true }],
    ['Alt', { altKey: true }],
    ['botão do meio', { button: 1 }],
  ])('%s deixa o navegador seguir o link', (_nome, alteracao) => {
    expect(ehCliqueSimples({ ...CLIQUE_SIMPLES, ...alteracao })).toBe(false);
  });
});
