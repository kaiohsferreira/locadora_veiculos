import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CabecalhoPainelFinanceiro } from './CabecalhoPainelFinanceiro';

describe('CabecalhoPainelFinanceiro', () => {
  it('mostra o rótulo, o título e o subtítulo do desenho', () => {
    const marcado = renderToStaticMarkup(<CabecalhoPainelFinanceiro carregandoPeriodo={false} />);

    expect(marcado).toContain('<h1');
    expect(marcado).toContain('Contas a receber');
    expect(marcado).not.toContain('Gestão Financeira');
    expect(marcado).not.toContain('&amp;');
    expect(marcado).toContain('Recebido, a receber, em atraso e ticket médio das cobranças da locadora.');
  });

  it('mostra a linha de período com as datas do servidor', () => {
    const marcado = renderToStaticMarkup(
      <CabecalhoPainelFinanceiro periodo={{ deStr: '01/11/2026', ateStr: '30/11/2026' }} carregandoPeriodo={false} />,
    );

    expect(marcado).toContain('Período: 01/11/2026 a 30/11/2026');
  });

  it('o período é texto de apoio, sem pílula nem caixa (como o protótipo)', () => {
    const marcado = renderToStaticMarkup(
      <CabecalhoPainelFinanceiro periodo={{ deStr: '01/11/2026', ateStr: '30/11/2026' }} carregandoPeriodo={false} />,
    );

    expect(marcado).toContain('<p class="text-corpo-denso text-texto-secundario">Período: 01/11/2026 a 30/11/2026</p>');
    expect(marcado).not.toContain('rounded-md');
  });

  it('o link de custos aparece quando recebido e some quando não há', () => {
    const com = renderToStaticMarkup(
      <CabecalhoPainelFinanceiro carregandoPeriodo={false} linkCustos={<a href="/custos">Custos e resultado</a>} />,
    );
    const sem = renderToStaticMarkup(<CabecalhoPainelFinanceiro carregandoPeriodo={false} />);

    expect(com).toContain('Custos e resultado');
    expect(sem).not.toContain('Custos e resultado');
  });

  it('enquanto carrega, mostra o esqueleto no lugar do período', () => {
    const marcado = renderToStaticMarkup(<CabecalhoPainelFinanceiro carregandoPeriodo />);

    expect(marcado).toContain('animate-pulse');
    expect(marcado).not.toContain('Período:');
  });

  it('sem período e sem carregamento (erro), não mostra a linha de período', () => {
    const marcado = renderToStaticMarkup(<CabecalhoPainelFinanceiro carregandoPeriodo={false} />);

    expect(marcado).not.toContain('Período:');
    expect(marcado).not.toContain('animate-pulse');
  });
});
