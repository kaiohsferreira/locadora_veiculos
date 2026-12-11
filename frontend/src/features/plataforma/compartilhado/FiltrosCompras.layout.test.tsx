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
describe('FiltrosCompras: uma linha só (protótipo .flt)', () => {
  const html = renderToStaticMarkup(<FiltrosCompras {...PROPS_PADRAO} />);

  it('locadora, filtros da aba, período e Limpar ficam na mesma linha, com quebra e alinhados pelo topo', () => {
    expect(html).toContain('class="flex flex-wrap items-start gap-4"');
  });

  it('o select de locadora ocupa a largura abaixo de sm e 16rem a partir de sm', () => {
    expect(html).toContain('class="flex w-full flex-col gap-1 sm:w-64"');
  });

  it('o período entra na linha (sem caixa própria) e o Aplicar fica alinhado ao campo', () => {
    expect(html).toContain('De');
    expect(todasAsClasses(html)).toContain('sm:w-40');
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

  it('com slotCodigo nulo (cabeçalho ainda sem montar), o campo de código não aparece no meio dos filtros', () => {
    const semCodigo = renderToStaticMarkup(<FiltrosCompras {...PROPS_PADRAO} slotCodigo={null} />);

    expect(semCodigo).not.toContain('Abrir reserva pelo código');
  });

  it('sem slotCodigo (undefined), o campo de código sai embaixo da linha de filtros, no próprio lugar', () => {
    expect(html).toContain('Abrir reserva pelo código');
  });
});
