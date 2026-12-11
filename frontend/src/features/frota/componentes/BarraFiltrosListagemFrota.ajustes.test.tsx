import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BarraFiltrosListagemFrota, type BarraFiltrosListagemFrotaProps } from './BarraFiltrosListagemFrota';

function barra(parcial: Partial<BarraFiltrosListagemFrotaProps> = {}): string {
  return renderToStaticMarkup(
    <BarraFiltrosListagemFrota
      busca=""
      aoMudarBusca={() => undefined}
      opcoesCategoria={[]}
      idCategoria=""
      aoMudarCategoria={() => undefined}
      erroCategorias={false}
      aoTentarCategorias={() => undefined}
      podeLimpar={false}
      aoLimpar={() => undefined}
      {...parcial}
    />,
  );
}

describe('BarraFiltrosListagemFrota: a situação não está aqui (ela são as pílulas acima da tabela)', () => {
  it('tem a busca e a categoria, e só uma lista suspensa (a categoria)', () => {
    const marcado = barra();

    expect(marcado.match(/<select/g)).toHaveLength(1);
    expect(marcado).toContain('type="search"');
    expect(marcado).not.toContain('name="status"');
  });

  it('o botão Limpar vem desligado quando não há filtro aplicado', () => {
    const marcado = barra({ podeLimpar: false });

    expect(marcado).toMatch(/<button[^>]*disabled=""[^>]*>/);
  });
});

describe('BarraFiltrosListagemFrota: filtro da locadora (só a equipe da plataforma)', () => {
  it('com filtroLocadora, o filtro aparece dentro da barra, depois da categoria', () => {
    const marcado = barra({ filtroLocadora: <span>Filtro da locadora</span> });

    expect(marcado).toContain('<span>Filtro da locadora</span>');
    expect(marcado.indexOf('<select')).toBeLessThan(marcado.indexOf('Filtro da locadora'));
  });

  it('sem filtroLocadora, o filtro da locadora não aparece', () => {
    const marcado = barra();

    expect(marcado).not.toContain('Filtro da locadora');
  });
});
