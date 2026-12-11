import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import { TrilhaRetirada } from './TrilhaRetirada';

describe('TrilhaRetirada', () => {
  it('o link "Locações" tem alvo de 44 px (min-h-11) e alinha o texto no centro, sem mudar o desenho', () => {
    const html = renderToStaticMarkup(<MemoryRouter><TrilhaRetirada /></MemoryRouter>);
    const abertura = html.slice(html.lastIndexOf('<a ', html.indexOf(M.trilhaLocacoes)), html.indexOf(M.trilhaLocacoes));
    expect(abertura).toContain('min-h-11');
    expect(abertura).toContain('inline-flex');
    expect(abertura).toContain('items-center');
    expect(abertura).toContain('transition-colors');
  });

  it('o rótulo "Despacho" e a página atual seguem como texto, sem link', () => {
    const html = renderToStaticMarkup(<MemoryRouter><TrilhaRetirada /></MemoryRouter>);
    expect(html).toContain(M.trilhaDespacho);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('aria-current="page"');
  });

  it('os separadores são "/" escondidos do leitor (protótipo BoRetirada), sem seta', () => {
    const html = renderToStaticMarkup(<MemoryRouter><TrilhaRetirada /></MemoryRouter>);
    expect(html.split('<span aria-hidden="true" class="text-texto-secundario">/</span>').length - 1).toBe(2);
    expect(html).not.toContain('chevron_right');
  });
});
