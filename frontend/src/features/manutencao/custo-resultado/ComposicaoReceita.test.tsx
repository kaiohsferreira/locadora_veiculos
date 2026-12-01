import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ComposicaoReceita } from './ComposicaoReceita';
import { RESULTADO_ADMIN, RESULTADO_VAZIO_ADMIN } from './fixturasCustoResultado';

describe('ComposicaoReceita', () => {
  it('mostra o título, as duas barras com o percentual e o nome acessível de cada uma', () => {
    const marcado = renderToStaticMarkup(<ComposicaoReceita dados={RESULTADO_ADMIN} />);
    expect(marcado).toContain('Composição da receita');
    expect(marcado).toContain('aria-label="Locações: 69,5%"');
    expect(marcado).toContain('aria-label="Seminovos: 30,5%"');
    expect(marcado).toContain('value="69.5"');
    expect(marcado).toContain('value="30.5"');
  });

  it('sem receita no período, as barras ficam zeradas e o percentual vira o traço', () => {
    const marcado = renderToStaticMarkup(
      <ComposicaoReceita dados={{ ...RESULTADO_VAZIO_ADMIN, percentualLocacoes: null, percentualSeminovos: null }} />,
    );
    expect(marcado).toContain('aria-label="Locações: —"');
    expect(marcado).toContain('value="0"');
  });
});
