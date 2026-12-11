import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { CabecalhoPaginaBackOffice } from './CabecalhoPaginaBackOffice';

function renderizar(props: Parameters<typeof CabecalhoPaginaBackOffice>[0]): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <CabecalhoPaginaBackOffice {...props} />
    </MemoryRouter>,
  );
}

describe('CabecalhoPaginaBackOffice', () => {
  it('o título vai num h1 na largura 125% e no tamanho de título de página', () => {
    const html = renderizar({ titulo: 'Gestão de frota' });

    expect(html).toMatch(/<h1 class="text-titulo-pagina largura-125 text-preto">Gestão de frota<\/h1>/);
  });

  it('a descrição aparece abaixo do título, em texto secundário', () => {
    const html = renderizar({ titulo: 'Frota', descricao: 'Controle geral de veículos.' });

    expect(html).toContain('<p class="text-corpo text-texto-secundario">Controle geral de veículos.</p>');
    expect(html.indexOf('<h1')).toBeLessThan(html.indexOf('Controle geral'));
  });

  it('sem trilha, não há navegação de trilha; com trilha, o último item vai marcado como página atual', () => {
    expect(renderizar({ titulo: 'Frota' })).not.toContain('Trilha de navegação');

    const html = renderizar({ titulo: 'Frota', trilha: ['Operação', 'Frota'] });
    expect(html).toContain('aria-label="Trilha de navegação"');
    expect(html).toContain('aria-current="page"');
    expect(html.indexOf('Operação')).toBeLessThan(html.indexOf('<h1'));
  });

  it('as ações ficam à direita e descem para uma coluna no celular', () => {
    const html = renderizar({ titulo: 'Frota', acoes: <button type="button">Cadastrar</button> });

    expect(html).toContain('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between');
    expect(html).toContain('<button type="button">Cadastrar</button>');
  });

  it('sem ações, não cria o contêiner delas', () => {
    expect(renderizar({ titulo: 'Frota' })).not.toContain('flex flex-wrap items-center gap-3');
  });
});
