import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { TrilhaBackOffice, type TomTrilha } from './TrilhaBackOffice';

const ITENS = ['Operações', 'Seguros e sinistros', 'Sinistro #SIN-2026-0892'];
const SEPARADOR = '<span aria-hidden="true">/</span>';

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

  it('sem tom, o último item fica preto e a trilha não usa caixa alta (desenho novo)', () => {
    const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} />);

    expect(html).toMatch(/<span aria-current="page" class="font-semibold text-preto">Sinistro #SIN-2026-0892<\/span>/);
    expect(html).not.toContain('uppercase');
    expect(html).not.toContain('text-orange-acao');
    expect(html).not.toContain('text-frota-oficina');
  });

  it('os itens anteriores vêm com o rótulo padrão da trilha e, no tom antigo, sem perder o separador', () => {
    const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} tom="acao" />);

    expect(html).toContain('aria-label="Trilha de navegação"');
    expect(html).toContain('>Operações<');
    expect(html).toContain('>Seguros e sinistros<');
    expect(html).toContain(SEPARADOR);
  });

  it('todos os tons usam "/" como separador (protótipo) e nenhum usa seta', () => {
    const tons: readonly TomTrilha[] = ['padrao', 'acao', 'oficina', 'sobrePreto'];
    for (const tom of tons) {
      const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} tom={tom} />);

      // Dois itens anteriores, cada um com o seu "/" escondido do leitor.
      expect(html.split(SEPARADOR).length - 1).toBe(2);
      expect(html).not.toContain('chevron_right');
      expect(html).not.toContain('material-symbols');
    }
  });

  it('tom sobrePreto: texto sobre-preto-apagado, último item branco e marcado', () => {
    const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} tom="sobrePreto" />);

    expect(html).toContain('text-sobre-preto-apagado');
    expect(html).toMatch(/<span aria-current="page" class="font-semibold text-branco">Sinistro #SIN-2026-0892<\/span>/);
    expect(html).not.toContain('text-preto"');
  });

  it('sem tom, a trilha usa o padrão preto (nada de cor de faixa preta)', () => {
    const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} />);

    expect(html).not.toContain('text-sobre-preto-apagado');
    expect(html).not.toContain('text-branco');
  });

  it('cada item da trilha tem alvo de 44 px de altura (min-h-11), sem mudar o desenho do texto', () => {
    const html = renderToStaticMarkup(<TrilhaBackOffice itens={ITENS} />);

    const itens = html.match(/<li class="[^"]*"/g) ?? [];
    expect(itens).toHaveLength(ITENS.length);
    for (const item of itens) {
      expect(item).toContain('min-h-11');
      expect(item).toContain('inline-flex');
      expect(item).toContain('items-center');
    }
  });
});
