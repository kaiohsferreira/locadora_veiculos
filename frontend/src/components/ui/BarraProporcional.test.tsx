import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BarraProporcional, type ParteBarra } from './BarraProporcional';

const partes: ParteBarra[] = [
  { chave: 'locados', rotulo: 'Locados', valor: 137, situacao: 'neutra', textoValor: '137 (68,5%)' },
  { chave: 'reservados', rotulo: 'Reservados', valor: 14, situacao: 'reservada', textoValor: '14 (7%)' },
  { chave: 'parados', rotulo: 'Parados', valor: 0, situacao: 'atraso', textoValor: '0' },
];

describe('BarraProporcional', () => {
  it('mostra a faixa de 14 px com uma parte por situação, sem as partes de valor zero', () => {
    const html = renderToStaticMarkup(<BarraProporcional partes={partes} rotuloGrafico="Situação da frota" />);
    expect(html).toContain('<figure aria-label="Situação da frota"');
    expect(html).toContain('h-3.5');
    expect(html).toContain('bg-situacao-neutra-bolinha');
    expect(html).toContain('bg-situacao-reservada-barra');
    expect(html.match(/style="flex-grow:[^"]*"/g)).toHaveLength(2);
  });

  it('sempre mostra a legenda em texto, inclusive para a parte de valor zero', () => {
    const html = renderToStaticMarkup(<BarraProporcional partes={partes} rotuloGrafico="Situação da frota" />);
    expect(html).toContain('137 (68,5%)');
    expect(html).toContain('Reservados');
    expect(html).toContain('Parados');
  });
});
