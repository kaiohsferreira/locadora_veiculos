import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BotoesRapidos } from './BotoesRapidos';

const opcoes = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: 'sete', rotulo: '7 dias' },
];

describe('BotoesRapidos', () => {
  it('marca a opção escolhida com aria-pressed e mantém os demais como não pressionados', () => {
    const html = renderToStaticMarkup(
      <BotoesRapidos opcoes={opcoes} valor="sete" aoMudar={() => undefined} rotuloGrupo="Período" />,
    );
    expect(html).toContain('<legend class="sr-only">Período</legend>');
    expect(html).toMatch(/aria-pressed="false"[^>]*>Hoje/);
    expect(html).toMatch(/aria-pressed="true"[^>]*>7 dias/);
  });

  it('as pílulas têm 44 px de altura mínima', () => {
    const html = renderToStaticMarkup(
      <BotoesRapidos opcoes={opcoes} valor="hoje" aoMudar={() => undefined} rotuloGrupo="Período" />,
    );
    expect(html).toContain('min-h-11');
    expect(html).toContain('rounded-pilula');
  });
});
