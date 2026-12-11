import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Abas } from './Abas';

const abas = [
  { valor: 'alugar', rotulo: 'Alugar veículo' },
  { valor: 'comprar', rotulo: 'Comprar seminovo' },
];

describe('Abas', () => {
  it('é um grupo de botões, com a aba ativa marcada por aria-pressed', () => {
    const html = renderToStaticMarkup(
      <Abas abas={abas} valor="comprar" aoMudar={() => undefined} rotuloGrupo="Tipo de busca" />,
    );
    expect(html).toContain('<fieldset');
    expect(html).toContain('<legend class="sr-only">Tipo de busca</legend>');
    expect(html).not.toContain('role="tab"');
    expect(html).not.toContain('aria-selected');
    expect(html).toMatch(/aria-pressed="false"[^>]*>Alugar veículo/);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Comprar seminovo/);
  });

  it('usa o sublinhado preto de 3 px na aba ativa, pelo estado aria-pressed', () => {
    const html = renderToStaticMarkup(
      <Abas abas={abas} valor="alugar" aoMudar={() => undefined} rotuloGrupo="Tipo de busca" />,
    );
    expect(html).toContain('border-b-[3px]');
    expect(html).toContain('aria-pressed:border-preto');
  });
});
