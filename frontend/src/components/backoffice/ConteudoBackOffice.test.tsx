import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConteudoBackOffice } from './ConteudoBackOffice';

describe('ConteudoBackOffice', () => {
  it('aplica a margem lateral da página, o recuo de 36 px no topo e os 72 px de baixo', () => {
    const html = renderToStaticMarkup(<ConteudoBackOffice>Bloco</ConteudoBackOffice>);

    expect(html).toContain('px-margem-pagina');
    expect(html).toContain('pt-9');
    expect(html).toContain('pb-[4.5rem]');
  });

  it('põe os blocos numa coluna com 28 px entre eles', () => {
    const html = renderToStaticMarkup(
      <ConteudoBackOffice>
        <p>Primeiro</p>
        <p>Segundo</p>
      </ConteudoBackOffice>,
    );

    expect(html).toContain('flex min-w-0 flex-1 flex-col gap-7');
    expect(html.indexOf('Primeiro')).toBeLessThan(html.indexOf('Segundo'));
  });

  it('aceita classes extras sem perder as da página', () => {
    const html = renderToStaticMarkup(<ConteudoBackOffice className="meu-ajuste">x</ConteudoBackOffice>);

    expect(html).toContain('meu-ajuste');
    expect(html).toContain('px-margem-pagina');
  });
});
