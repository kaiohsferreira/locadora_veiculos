import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FiltroSegmentado } from './FiltroSegmentado';

const opcoes = [
  { valor: 'todas', rotulo: 'Todos' },
  { valor: 'disponiveis', rotulo: 'Disponíveis' },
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

  it('a opção marcada vira bloco preto com texto branco (aria-pressed)', () => {
    const html = renderToStaticMarkup(
      <FiltroSegmentado opcoes={opcoes} valor="todas" aoMudar={() => undefined} rotuloGrupo="Situação" />,
    );
    expect(html).toContain('aria-pressed:bg-preto');
    expect(html).toContain('aria-pressed:text-branco');
  });
});
