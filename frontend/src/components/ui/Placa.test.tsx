import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Placa } from './Placa';

describe('Placa', () => {
  it('mostra o texto da placa com a faixa azul no topo e a borda preta', () => {
    const html = renderToStaticMarkup(<Placa placa="BRA2E19" />);
    expect(html).toContain('BRA2E19');
    expect(html).toContain('border-t-placa-azul');
    expect(html).toContain('border-preto');
    expect(html).toContain('rounded-miudo');
  });

  it('não usa cor literal nem sombra', () => {
    const html = renderToStaticMarkup(<Placa placa="BRA2E19" />);
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,6}/);
    expect(html).not.toContain('shadow');
  });
});
