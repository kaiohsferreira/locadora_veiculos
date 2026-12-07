import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_COMPRAS_LIMPAR_FILTROS } from '@/lib/mensagens';
import { FiltrosCompras, type FiltrosComprasProps } from './FiltrosCompras';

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

const PROPS_PADRAO: FiltrosComprasProps = {
  idLocadora: undefined,
  aoMudarLocadora: () => undefined,
  opcoesLocadora: [],
  erroLocadoras: false,
  carregandoLocadoras: false,
  truncadoLocadoras: false,
  limiteLocadoras: 0,
  extras: <span>filtro extra</span>,
  periodo: undefined,
  aoAplicarPeriodo: () => undefined,
  rotuloCodigo: 'Abrir reserva pelo código',
  aoAbrirCodigo: () => undefined,
  erroCodigo: undefined,
  abrindoCodigo: false,
  comFiltro: true,
  aoLimparFiltros: () => undefined,
};

// Trava de classe (R14), não prova de layout: a prova no navegador é do orquestrador.
describe('FiltrosCompras: primeira linha (R10-C)', () => {
  const html = renderToStaticMarkup(<FiltrosCompras {...PROPS_PADRAO} />);

  it('a linha de controles empilha abaixo de sm e vira linha com quebra a partir de sm', () => {
    expect(html).toContain('class="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start"');
  });

  it('o select de locadora ocupa a largura abaixo de sm e 16rem a partir de sm', () => {
    expect(html).toContain('class="flex w-full flex-col gap-1 sm:w-64"');
  });

  it('o Limpar filtros ocupa a largura abaixo de sm, volta à natural em sm e alinha com sm:mt-6', () => {
    expect(classesDoBotao(html, MENSAGEM_COMPRAS_LIMPAR_FILTROS)).toEqual(
      expect.arrayContaining(['w-full', 'sm:w-auto', 'sm:mt-6']),
    );
  });

  it('nenhum elemento tem mt-6 solto, nem o Limpar filtros', () => {
    expect(todasAsClasses(html)).not.toContain('mt-6');
  });

  it('os filtros próprios da aba chegam sem mudança (o envoltório fica com quem o montou)', () => {
    expect(html).toContain('filtro extra');
  });
});
