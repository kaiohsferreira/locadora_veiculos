import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FiltroSegmentado } from './FiltroSegmentado';

const opcoes = [
  { valor: 'todas', rotulo: 'Todos', contagem: 200, percentual: '100%' },
  { valor: 'disponiveis', rotulo: 'Disponíveis', contagem: 1370, percentual: '18,5%', situacao: 'disponivel' as const },
];

describe('FiltroSegmentado', () => {
  it('marca a opção escolhida com aria-pressed', () => {
    const html = renderToStaticMarkup(
      <FiltroSegmentado opcoes={opcoes} valor="todas" aoMudar={() => undefined} rotuloGrupo="Situação" />,
    );
    expect(html).toContain('<fieldset');
    expect(html).toContain('<legend class="sr-only">Situação</legend>');
    expect(html).toMatch(/aria-pressed="true"[^>]*>(<span>)?Todos/);
    expect(html).toMatch(/aria-pressed="false"[^>]*>(<span>)?Disponíveis/);
  });

  it('mostra contagem formatada e percentual nos cartões', () => {
    const html = renderToStaticMarkup(
      <FiltroSegmentado opcoes={opcoes} valor="todas" aoMudar={() => undefined} rotuloGrupo="Situação" variante="cartoes" />,
    );
    expect(html).toContain('1.370');
    expect(html).toContain('18,5%');
    expect(html).toContain('bg-situacao-disponivel-bolinha');
  });

  it('na variante segmentada não mostra contagem nem percentual', () => {
    const html = renderToStaticMarkup(
      <FiltroSegmentado opcoes={opcoes} valor="todas" aoMudar={() => undefined} rotuloGrupo="Situação" />,
    );
    expect(html).not.toContain('18,5%');
    expect(html).toContain('aria-pressed:bg-preto');
  });
});
