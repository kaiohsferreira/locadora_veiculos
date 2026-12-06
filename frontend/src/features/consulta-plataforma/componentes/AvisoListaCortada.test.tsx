import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AvisoListaCortada } from './AvisoListaCortada';

const TEXTO = 'Mostrando os primeiros 200 itens. Use os filtros para ver o restante.';

describe('AvisoListaCortada', () => {
  it('aparece com o texto quando a lista foi cortada', () => {
    const html = renderToStaticMarkup(<AvisoListaCortada cortada />);

    expect(html).toContain(TEXTO);
    expect(html).toMatch(/^<output\b/);
  });

  it('não aparece quando a lista veio inteira', () => {
    expect(renderToStaticMarkup(<AvisoListaCortada cortada={false} />)).toBe('');
  });
});
