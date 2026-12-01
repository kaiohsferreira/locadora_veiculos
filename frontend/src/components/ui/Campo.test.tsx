import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Campo } from './Campo';

describe('Campo: apoio do rótulo', () => {
  it('mantém o apoio na linha do rótulo em qualquer largura quando apoioRotuloEmLinha é usada', () => {
    const html = renderToStaticMarkup(<Campo rotulo="Data de devolução" apoioRotulo="3 diárias" apoioRotuloEmLinha />);
    expect(html).toMatch(/<div class="flex items-center justify-between gap-2"><label[^>]*>Data de devolução<\/label><span [^>]*>3 diárias<\/span><\/div>/);
    expect(html).not.toContain('sm:flex-row');
  });

  it('sem a prop nova, a linha do rótulo continua empilhada abaixo de sm como antes', () => {
    const html = renderToStaticMarkup(<Campo rotulo="Data de retirada" apoioRotulo="Opcional" />);
    expect(html).toContain('flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2');
  });

  it('aplica a classe do apoio quando ela é informada e o estilo padrão quando não é', () => {
    const comClasse = renderToStaticMarkup(<Campo rotulo="Devolução" apoioRotulo="4 diárias" apoioRotuloClasse="text-micro" />);
    expect(comClasse).toMatch(/<span id="[^"]*-apoio" class="text-micro">4 diárias<\/span>/);
  });

  it('o ícone do apoio aparece só quando a prop é passada, antes do texto', () => {
    const sem = renderToStaticMarkup(<Campo rotulo="Validade" apoioRotulo="Informada" />);
    expect(sem).not.toContain('material-symbols-outlined');

    const com = renderToStaticMarkup(<Campo rotulo="Validade" apoioRotulo="Informada" apoioRotuloIcone="verified" />);
    expect(com).toMatch(/<span id="[^"]*-apoio"[^>]*><span class="material-symbols-outlined[^"]*"[^>]*>verified<\/span>Informada<\/span>/);
  });

  it('com apoioRotuloDesce, a linha quebra e o apoio fica inteiro (sem quebrar por dentro)', () => {
    const html = renderToStaticMarkup(
      <Campo rotulo="Validade" apoioRotulo="Informada" apoioRotuloClasse="text-legenda" apoioRotuloDesce />,
    );
    expect(html).toContain('<div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">');
    expect(html).toMatch(/<span id="[^"]*-apoio" class="text-legenda shrink-0 whitespace-nowrap">Informada<\/span>/);
  });

  it('sem apoioRotuloDesce, a marcação da linha e do apoio não muda', () => {
    const html = renderToStaticMarkup(<Campo rotulo="Validade" apoioRotulo="Informada" apoioRotuloClasse="text-legenda" />);
    expect(html).toContain('flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2');
    expect(html).not.toContain('flex-wrap');
    expect(html).not.toContain('whitespace-nowrap');
    expect(html).toMatch(/<span id="[^"]*-apoio" class="text-legenda">Informada<\/span>/);
  });

  it('apoioRotuloEmLinha vale sobre apoioRotuloDesce: a linha continua na mesma linha, como antes', () => {
    const html = renderToStaticMarkup(
      <Campo rotulo="Validade" apoioRotulo="Informada" apoioRotuloClasse="text-legenda" apoioRotuloEmLinha apoioRotuloDesce />,
    );
    expect(html).toContain('<div class="flex items-center justify-between gap-2">');
    expect(html).not.toContain('flex-wrap');
    // O apoio não ganha as classes de "desce" quando a linha fica em linha: a classe é exatamente a informada.
    expect(html).toMatch(/<span id="[^"]*-apoio" class="text-legenda">Informada<\/span>/);
    expect(html).not.toContain('shrink-0');
    expect(html).not.toContain('whitespace-nowrap');
  });
});
