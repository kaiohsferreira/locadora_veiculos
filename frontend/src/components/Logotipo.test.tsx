import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Logotipo } from './Logotipo';

describe('Logotipo', () => {
  it('desenha as duas barras do protótipo em SVG 26 × 18, na cor de acento, sem cor literal', () => {
    const html = renderToStaticMarkup(<Logotipo />);
    expect(html).toContain('<svg width="26" height="18" viewBox="0 0 26 18"');
    expect(html).toContain('<path d="M7 0h6L6 18H0zM18 0h6l-7 18h-6z"');
    expect(html).toContain('text-acento');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,6}/);
  });

  it('escreve AUTOVIA em largura 125% e no tamanho de 19 px por padrão (portal)', () => {
    const html = renderToStaticMarkup(<Logotipo />);
    expect(html).toContain('AUTOVIA');
    expect(html).toContain('largura-125');
    expect(html).toContain('text-marca-portal');
    expect(html).not.toContain('text-marca-backoffice');
  });

  it('o tamanho do back office é de 17 px', () => {
    const html = renderToStaticMarkup(<Logotipo tamanho="backoffice" />);
    expect(html).toContain('text-marca-backoffice');
    expect(html).not.toContain('text-marca-portal');
  });

  it('usa texto preto no tema claro e branco no escuro', () => {
    expect(renderToStaticMarkup(<Logotipo tema="claro" />)).toContain('text-preto');
    const escuro = renderToStaticMarkup(<Logotipo tema="escuro" subtitulo="Back office" />);
    expect(escuro).toContain('text-branco');
    expect(escuro).toContain('Back office');
  });
});
