import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LinkAcao } from './LinkAcao';

function renderizar(tela: ReactElement): string {
  return renderToStaticMarkup(<MemoryRouter>{tela}</MemoryRouter>);
}

describe('LinkAcao', () => {
  it('é um link sublinhado com 44 px de altura', () => {
    const html = renderizar(<LinkAcao to="/veiculos">Ver modelos</LinkAcao>);
    expect(html).toContain('href="/veiculos"');
    expect(html).toContain('Ver modelos');
    expect(html).toContain('underline');
    expect(html).toContain('min-h-11');
  });

  it('na versão sobre preto usa texto branco', () => {
    const html = renderizar(<LinkAcao to="/entrar" tema="sobrePreto">Entrar</LinkAcao>);
    expect(html).toContain('text-branco');
    expect(html).toContain('focus-visible:outline-acento-foco-sobre-preto');
  });
});
