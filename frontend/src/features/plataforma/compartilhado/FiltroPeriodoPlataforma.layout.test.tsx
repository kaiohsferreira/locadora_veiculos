import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_COMPRAS_PERIODO_APLICAR } from '@/lib/mensagens';
import { FiltroPeriodoPlataforma } from './FiltroPeriodoPlataforma';

/** Todas as classes do HTML, token a token. */
function todasAsClasses(html: string): string[] {
  return [...html.matchAll(/class="([^"]*)"/g)].flatMap((casa) => casa[1].split(' '));
}

/** Classes do botão cujo texto é o informado (cada botão começa em "<button"). */
function classesDoBotao(html: string, texto: string): string[] {
  const parte = html.split('<button').find((pedaco) => pedaco.includes(`>${texto}</button>`));
  const classe = parte?.match(/class="([^"]*)"/);
  return classe ? classe[1].split(' ') : [];
}

function ocorrencias(html: string, trecho: string): number {
  return html.split(trecho).length - 1;
}

// Trava de classe (R14), não prova de layout: a prova no navegador é do orquestrador.
describe('FiltroPeriodoPlataforma: layout das datas e do Aplicar (R10-A)', () => {
  const html = renderToStaticMarkup(<FiltroPeriodoPlataforma aplicado={undefined} aoAplicar={() => undefined} />);

  it('o formulário empilha abaixo de sm e vira linha a partir de sm', () => {
    expect(html).toContain('class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start"');
  });

  it('as duas datas ocupam a largura do cartão abaixo de sm e 10rem a partir de sm', () => {
    expect(ocorrencias(html, 'class="w-full sm:w-40"')).toBe(2);
  });

  it('o Aplicar ocupa a largura abaixo de sm, volta à natural em sm e alinha pelo topo com sm:mt-6', () => {
    const classes = classesDoBotao(html, MENSAGEM_COMPRAS_PERIODO_APLICAR);

    expect(classes).toEqual(expect.arrayContaining(['w-full', 'sm:w-auto', 'sm:mt-6']));
  });

  it('nenhum elemento tem mt-6 solto', () => {
    expect(todasAsClasses(html)).not.toContain('mt-6');
  });
});
