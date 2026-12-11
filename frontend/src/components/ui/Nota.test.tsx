import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Nota } from './Nota';

describe('Nota', () => {
  it('mostra o texto com fundo cinza claro e o ícone de informação decorativo', () => {
    const html = renderToStaticMarkup(<Nota>Confira os documentos antes de liberar o termo.</Nota>);
    expect(html).toContain('Confira os documentos antes de liberar o termo.');
    expect(html).toContain('bg-cinza-medio');
    expect(html).toContain('>info<');
    expect(html).toContain('aria-hidden="true"');
  });

  it('aceita outro ícone', () => {
    const html = renderToStaticMarkup(<Nota icone="warning">Atenção</Nota>);
    expect(html).toContain('>warning<');
  });
});
