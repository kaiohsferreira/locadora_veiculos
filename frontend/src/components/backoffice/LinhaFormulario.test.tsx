import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LinhaFormulario } from './LinhaFormulario';

describe('LinhaFormulario', () => {
  it('os filhos dividem a linha com no mínimo 220 px e quebram quando não cabem', () => {
    const html = renderToStaticMarkup(
      <LinhaFormulario>
        <div>Placa</div>
        <div>Chassi</div>
      </LinhaFormulario>,
    );

    expect(html).toContain('flex flex-wrap gap-x-4 gap-y-5');
    // O React escapa `>` nos atributos (vira `&gt;`): confere o trecho sem o seletor.
    expect(html).toContain('flex-[1_1_220px]');
    expect(html).toContain('min-w-0');
  });

  it('mantém a ordem dos campos', () => {
    const html = renderToStaticMarkup(
      <LinhaFormulario>
        <div>Primeiro</div>
        <div>Segundo</div>
      </LinhaFormulario>,
    );

    expect(html.indexOf('Primeiro')).toBeLessThan(html.indexOf('Segundo'));
  });

  it('aceita classes extras sem perder as da linha', () => {
    const html = renderToStaticMarkup(<LinhaFormulario className="mt-2">x</LinhaFormulario>);

    expect(html).toContain('mt-2');
    expect(html).toContain('flex-wrap');
  });
});
