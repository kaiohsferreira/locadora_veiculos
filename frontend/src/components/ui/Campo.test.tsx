import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Campo } from './Campo';

describe('Campo: apoio do rótulo', () => {
  it('sem a prop nova, a linha do rótulo continua empilhada abaixo de sm como antes', () => {
    const html = renderToStaticMarkup(<Campo rotulo="Data de retirada" apoioRotulo="Opcional" />);
    expect(html).toContain('flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2');
  });

  it('aplica a classe do apoio quando ela é informada e o estilo padrão quando não é', () => {
    const comClasse = renderToStaticMarkup(<Campo rotulo="Devolução" apoioRotulo="4 diárias" apoioRotuloClasse="text-corpo-denso" />);
    expect(comClasse).toMatch(/<span id="[^"]*-apoio" class="text-corpo-denso">4 diárias<\/span>/);
  });

  it('o ícone do apoio aparece só quando a prop é passada, antes do texto', () => {
    const sem = renderToStaticMarkup(<Campo rotulo="Validade" apoioRotulo="Informada" />);
    expect(sem).not.toContain('material-symbols-outlined');

    const com = renderToStaticMarkup(<Campo rotulo="Validade" apoioRotulo="Informada" apoioRotuloIcone="verified" />);
    expect(com).toMatch(/<span id="[^"]*-apoio"[^>]*><span class="material-symbols-outlined[^"]*"[^>]*>verified<\/span>Informada<\/span>/);
  });

  it('com apoioRotuloDesce, a linha quebra e o apoio fica inteiro (sem quebrar por dentro)', () => {
    const html = renderToStaticMarkup(
      <Campo rotulo="Validade" apoioRotulo="Informada" apoioRotuloClasse="text-corpo-denso" apoioRotuloDesce />,
    );
    expect(html).toContain('<div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">');
    expect(html).toMatch(/<span id="[^"]*-apoio" class="text-corpo-denso shrink-0 whitespace-nowrap">Informada<\/span>/);
  });

  it('sem apoioRotuloDesce, a marcação da linha e do apoio não muda', () => {
    const html = renderToStaticMarkup(<Campo rotulo="Validade" apoioRotulo="Informada" apoioRotuloClasse="text-corpo-denso" />);
    expect(html).toContain('flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2');
    expect(html).not.toContain('flex-wrap');
    expect(html).not.toContain('whitespace-nowrap');
    expect(html).toMatch(/<span id="[^"]*-apoio" class="text-corpo-denso">Informada<\/span>/);
  });

});
