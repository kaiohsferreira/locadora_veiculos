import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ComposicaoReceita } from './ComposicaoReceita';
import { RESULTADO_ADMIN, RESULTADO_VAZIO_ADMIN } from './fixturasCustoResultado';

describe('ComposicaoReceita', () => {
  it('mostra o título, a figura com o nome acessível das duas partes e a legenda com o percentual', () => {
    const marcado = renderToStaticMarkup(<ComposicaoReceita dados={RESULTADO_ADMIN} />);
    expect(marcado).toContain('Composição da receita');
    expect(marcado).toContain('<figure aria-label="Locações: 69,5% Seminovos: 30,5%"');
    expect(marcado).toContain('aria-label="Locações: 69,5% Seminovos: 30,5%"');
    expect(marcado).toContain('<strong class="font-semibold text-preto">69,5%</strong>');
    expect(marcado).toContain('<strong class="font-semibold text-preto">30,5%</strong>');
  });

  it('a largura de cada parte segue o percentual do servidor (flex-grow)', () => {
    const marcado = renderToStaticMarkup(<ComposicaoReceita dados={RESULTADO_ADMIN} />);
    expect(marcado).toContain('flex-grow:69.5');
    expect(marcado).toContain('flex-grow:30.5');
  });

  it('sem receita no período, as partes ficam zeradas e o percentual vira o traço', () => {
    const marcado = renderToStaticMarkup(
      <ComposicaoReceita dados={{ ...RESULTADO_VAZIO_ADMIN, percentualLocacoes: null, percentualSeminovos: null }} />,
    );
    expect(marcado).toContain('aria-label="Locações: — Seminovos: —"');
    expect(marcado).toContain('flex-grow:0');
  });

  it('usa só tokens (preto e cinza de campo), sem as cores antigas', () => {
    const marcado = renderToStaticMarkup(<ComposicaoReceita dados={RESULTADO_ADMIN} />);
    expect(marcado).toContain('bg-preto');
    expect(marcado).toContain('bg-borda-campo');
    expect(marcado).not.toMatch(/steel|navy/);
  });
});
