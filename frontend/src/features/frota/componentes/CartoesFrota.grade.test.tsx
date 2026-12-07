import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_FROTA_CARREGANDO_RESUMO } from '@/lib/mensagens';
import { montarCartoesFrota } from '@/features/frota/cartoes/cartoesFrota';
import { CartoesFrota } from './CartoesFrota';

// Sem resposta da visão geral: os cinco cartões saem com valor ausente, e o layout é o mesmo do resumo pronto.
const CARTOES = montarCartoesFrota(undefined);

interface LinhaCartao {
  classes: string[];
  conteudo: string;
}

/** Classes como lista de palavras. */
function palavras(classe: string | undefined): string[] {
  return (classe ?? '').split(' ').filter(Boolean);
}

/** Classes de cada abertura da tag pedida, na ordem do HTML. */
function classesDasTags(html: string, tag: string): string[][] {
  const aberturas = html.match(new RegExp(`<${tag}\\b[^>]*>`, 'g')) ?? [];
  return aberturas.map((abertura) => palavras(/class="([^"]*)"/.exec(abertura)?.[1]));
}

/** Conteúdo de cada `<li>` do HTML, na ordem do HTML. */
function conteudosDosLi(html: string): string[] {
  const padrao = /<li\b[^>]*>([\s\S]*?)<\/li>/g;
  const conteudos: string[] = [];
  let achou = padrao.exec(html);
  while (achou !== null) {
    conteudos.push(achou[1] ?? '');
    achou = padrao.exec(html);
  }
  return conteudos;
}

/** Linhas com justify-between (sem `div` aninhada): as de cima têm o título, as de baixo têm a etiqueta. */
function linhasComJustify(html: string): LinhaCartao[] {
  const padrao = /<div class="([^"]*justify-between[^"]*)">([\s\S]*?)<\/div>/g;
  const linhas: LinhaCartao[] = [];
  let achou = padrao.exec(html);
  while (achou !== null) {
    linhas.push({ classes: palavras(achou[1]), conteudo: achou[2] ?? '' });
    achou = padrao.exec(html);
  }
  return linhas;
}

describe('CartoesFrota: grade 3 + 2 de 1024 a 1279 px e 5 lado a lado a partir de 1280 px', () => {
  it('o ul dos cartões prontos tem a grade nova e não tem lg:grid-cols-5', () => {
    const html = renderToStaticMarkup(<CartoesFrota cartoes={CARTOES} />);
    const lista = classesDasTags(html, 'ul')[0] ?? [];

    for (const classe of ['grid', 'grid-cols-1', 'gap-4', 'sm:grid-cols-2', 'lg:grid-cols-6', 'xl:grid-cols-5']) {
      expect(lista).toContain(classe);
    }
    expect(lista).not.toContain('lg:grid-cols-5');
  });

  it('são cinco itens, na ordem Total, Disponíveis, Locados, Oficina e Reservados', () => {
    const html = renderToStaticMarkup(<CartoesFrota cartoes={CARTOES} />);

    expect(CARTOES.map((cartao) => cartao.chave)).toEqual(['total', 'disponiveis', 'locados', 'oficina', 'reservados']);
    expect(classesDasTags(html, 'li')).toHaveLength(5);
    const itens = conteudosDosLi(html);
    expect(itens).toHaveLength(5);
    CARTOES.forEach((cartao, posicao) => {
      expect(itens[posicao]).toContain(cartao.titulo);
    });
  });

  it('os três primeiros itens ocupam 2 colunas de 1024 a 1279 px; os dois últimos, 3; todos têm min-w-0 e xl:col-span-1, no pronto e no esqueleto', () => {
    const pronto = renderToStaticMarkup(<CartoesFrota cartoes={CARTOES} />);
    const esqueleto = renderToStaticMarkup(<CartoesFrota cartoes={undefined} />);

    for (const html of [pronto, esqueleto]) {
      const itens = classesDasTags(html, 'li');
      expect(itens).toHaveLength(5);
      itens.forEach((classes, posicao) => {
        const esperada = posicao < 3 ? 'lg:col-span-2' : 'lg:col-span-3';
        const proibida = posicao < 3 ? 'lg:col-span-3' : 'lg:col-span-2';
        expect(classes).toContain('min-w-0');
        expect(classes).toContain('xl:col-span-1');
        expect(classes).toContain(esperada);
        expect(classes).not.toContain(proibida);
      });
    }
  });

  it('carregando: o ul dos esqueletos tem a mesma grade do ul pronto e cada li tem a classe da mesma posição', () => {
    const esqueleto = renderToStaticMarkup(<CartoesFrota cartoes={undefined} />);
    const pronto = renderToStaticMarkup(<CartoesFrota cartoes={CARTOES} />);

    expect(classesDasTags(esqueleto, 'ul')[0]).toEqual(classesDasTags(pronto, 'ul')[0]);
    expect(classesDasTags(esqueleto, 'li')).toHaveLength(5);
    expect(classesDasTags(esqueleto, 'li')).toEqual(classesDasTags(pronto, 'li'));
    expect(esqueleto).toContain(`aria-label="${MENSAGEM_FROTA_CARREGANDO_RESUMO}"`);
    expect(esqueleto.match(/<li\b[^>]*aria-hidden="true"/g)).toHaveLength(5);
  });

  it('a linha de baixo de cada cartão (com a etiqueta) tem gap-2, xl:gap-0 e min-[1366px]:gap-2; a etiqueta segue com shrink-0', () => {
    const html = renderToStaticMarkup(<CartoesFrota cartoes={CARTOES} />);
    const baixo = linhasComJustify(html).filter((linha) => !linha.conteudo.includes('<h2'));

    expect(baixo).toHaveLength(4);
    for (const linha of baixo) {
      expect(linha.classes).toEqual(expect.arrayContaining(['gap-2', 'xl:gap-0', 'min-[1366px]:gap-2']));
      expect(linha.conteudo).toContain('shrink-0');
    }
  });

  it('a linha de cima (título e ícone) tem gap-2 e não tem xl:gap-0', () => {
    const html = renderToStaticMarkup(<CartoesFrota cartoes={CARTOES} />);
    const cima = linhasComJustify(html).filter((linha) => linha.conteudo.includes('<h2'));

    expect(cima).toHaveLength(5);
    for (const linha of cima) {
      expect(linha.classes).toContain('gap-2');
      expect(linha.classes).not.toContain('xl:gap-0');
    }
  });
});
