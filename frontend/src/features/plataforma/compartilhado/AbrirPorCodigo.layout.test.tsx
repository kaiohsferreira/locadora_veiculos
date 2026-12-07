import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_COMPRAS_ABRIR } from '@/lib/mensagens';
import { AbrirPorCodigo } from './AbrirPorCodigo';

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

// Trava de classe (R14), não prova de layout: a prova no navegador é do orquestrador.
describe('AbrirPorCodigo: campo e Abrir (R10-B)', () => {
  it('o campo ocupa a largura do cartão abaixo de sm e 14rem a partir de sm', () => {
    const html = renderToStaticMarkup(
      <AbrirPorCodigo rotulo="Abrir reserva pelo código" aceitaPrefixo={false} aoAbrir={() => undefined} />,
    );

    expect(html).toContain('class="w-full sm:w-56"');
    expect(html).toContain('class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start"');
  });

  it('o Abrir ocupa a largura abaixo de sm, volta à natural em sm e alinha pelo topo com sm:mt-6', () => {
    const html = renderToStaticMarkup(
      <AbrirPorCodigo rotulo="Abrir reserva pelo código" aceitaPrefixo={false} aoAbrir={() => undefined} />,
    );

    expect(classesDoBotao(html, MENSAGEM_COMPRAS_ABRIR)).toEqual(
      expect.arrayContaining(['w-full', 'sm:w-auto', 'sm:mt-6']),
    );
    expect(todasAsClasses(html)).not.toContain('mt-6');
  });

  it('com a mensagem do servidor visível, o Abrir continua alinhado com sm:mt-6 e sem mt-6 solto', () => {
    const html = renderToStaticMarkup(
      <AbrirPorCodigo
        rotulo="Abrir reserva pelo código"
        aceitaPrefixo={false}
        aoAbrir={() => undefined}
        erroServidor="Código não encontrado."
      />,
    );

    expect(html).toContain('Código não encontrado.');
    expect(classesDoBotao(html, MENSAGEM_COMPRAS_ABRIR)).toEqual(expect.arrayContaining(['sm:mt-6']));
    expect(todasAsClasses(html)).not.toContain('mt-6');
  });
});
