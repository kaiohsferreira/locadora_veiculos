import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Paginacao } from './Paginacao';

// O componente não chama a API: o cliente HTTP só precisa existir se algo o importar.
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const BASE = { pagina: 1, tamanhoPagina: 10, total: 25, aoMudarPagina: () => undefined };

describe('Paginacao', () => {
  it('sem complemento, mostra só o resumo e os botões (como antes)', () => {
    const marcado = renderToStaticMarkup(<Paginacao {...BASE} rotuloItens="veículos" />);

    expect(marcado).toContain('Exibindo');
    expect(marcado).toContain('de');
    expect(marcado).toContain('veículos');
    expect(marcado).not.toContain('•');
  });

  it('com complemento, o conteúdo extra vai ao lado do resumo, separado só por espaçamento (sem símbolo)', () => {
    const marcado = renderToStaticMarkup(
      <Paginacao {...BASE} rotuloItens="veículos" complemento={<span>Linhas por página: 10</span>} />,
    );

    expect(marcado).toContain('Linhas por página: 10');
    expect(marcado).not.toContain('•');
    expect(marcado).toMatch(/<div class="flex flex-wrap items-center gap-x-6 gap-y-2">/);
    expect(marcado.indexOf('Exibindo')).toBeLessThan(marcado.indexOf('Linhas por página: 10'));
  });

  it('variante padrão com total zero continua mostrando "Nenhum registro encontrado." (as outras listas não mudam)', () => {
    const marcado = renderToStaticMarkup(<Paginacao {...BASE} total={0} />);

    expect(marcado).toContain('Nenhum registro encontrado.');
  });

  it('variante padrão: intervalo sem espaços, como antes', () => {
    const marcado = renderToStaticMarkup(<Paginacao {...BASE} />);

    expect(marcado).toContain('1–10');
    expect(marcado).toContain('px-4 py-3');
  });

  it('com centro, o conteúdo fica no meio: depois do resumo e antes dos botões (N5)', () => {
    const marcado = renderToStaticMarkup(<Paginacao {...BASE} centro={<span>Selo do centro</span>} />);

    expect(marcado).toContain('Selo do centro');
    expect(marcado.indexOf('Exibindo')).toBeLessThan(marcado.indexOf('Selo do centro'));
    expect(marcado.indexOf('Selo do centro')).toBeLessThan(marcado.indexOf('aria-label="Página anterior"'));
  });

  it('página atual marcada com aria-current', () => {
    const marcado = renderToStaticMarkup(<Paginacao {...BASE} pagina={2} />);

    expect(marcado).toContain('aria-current="page"');
    expect(marcado).toContain('aria-label="Página 2"');
  });

  it('variante textual (protótipo BoFinanceiro e BoVendas): resumo e dois botões de texto, sem números de página', () => {
    const marcado = renderToStaticMarkup(<Paginacao {...BASE} pagina={2} variante="textual" />);

    expect(marcado).toContain('Anterior');
    expect(marcado).toContain('Próxima');
    expect(marcado).toContain('aria-label="Página anterior"');
    expect(marcado).toContain('aria-label="Próxima página"');
    expect(marcado).not.toContain('aria-current="page"');
    expect(marcado).not.toContain('aria-label="Página 2"');
  });

  it('variante textual na primeira página desliga o Anterior', () => {
    const marcado = renderToStaticMarkup(<Paginacao {...BASE} pagina={1} variante="textual" />);

    expect(marcado).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Página anterior"/);
  });
});
