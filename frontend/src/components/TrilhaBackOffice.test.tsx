import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TrilhaBackOffice } from './TrilhaBackOffice';

const ITENS = ['Operações', 'Seguros e sinistros', 'Sinistro #SIN-2026-0892'];

describe('TrilhaBackOffice', () => {
  it('o último item vai marcado como página atual, no tom da tela 07 (frota-oficina)', () => {
    const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} tom="oficina" />);

    expect(html).toMatch(/<span aria-current="page" class="font-semibold text-frota-oficina">Sinistro #SIN-2026-0892<\/span>/);
    expect(html).not.toContain('text-orange-acao');
  });

  it('no tom da tela 17 (orange-acao), o último item usa o laranja de ação', () => {
    const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} tom="acao" />);

    expect(html).toMatch(/<span aria-current="page" class="font-semibold text-orange-acao">Sinistro #SIN-2026-0892<\/span>/);
    expect(html).not.toContain('text-frota-oficina');
  });

  it('os itens anteriores vêm com a seta e o rótulo padrão da trilha', () => {
    const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} tom="acao" />);

    expect(html).toContain('aria-label="Trilha de navegação"');
    expect(html).toContain('>Operações<');
    expect(html).toContain('>Seguros e sinistros<');
    expect(html).toContain('chevron_right');
  });
});
