import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { IndicadoresBackOffice } from './Indicadores';

const ITENS = [
  { chave: 'a', rotulo: 'Locadas', valor: '137', apoio: '68,5% da frota' },
  { chave: 'b', rotulo: 'Em atraso', valor: 'R$ 6.480,00', destaque: true },
  { chave: 'c', rotulo: 'Disponíveis', valor: '37' },
];

describe('IndicadoresBackOffice', () => {
  it('cada indicador é um div de lista de definição, com rótulo (dt) e número (dd) no tamanho de indicador', () => {
    const html = renderToStaticMarkup(<IndicadoresBackOffice itens={ITENS} />);

    expect(html.match(/<div class="[^"]*"><dt/g)?.length ?? 0).toBe(3);
    expect(html).toContain('<dt class="text-apoio-leitura text-texto-secundario">Locadas</dt>');
    expect(html).toContain('text-indicador-backoffice largura-125 font-semibold');
  });

  it('o número sai em vermelho de erro só quando destaque é verdadeiro', () => {
    const html = renderToStaticMarkup(<IndicadoresBackOffice itens={ITENS} />);

    expect(html).toMatch(/text-erro">R\$ 6\.480,00<\/dd>/);
    expect(html.match(/text-erro/g)?.length ?? 0).toBe(1);
  });

  it('o apoio aparece como segundo dd, só quando existe', () => {
    const html = renderToStaticMarkup(<IndicadoresBackOffice itens={ITENS} />);

    expect(html).toContain('68,5% da frota</dd>');
    expect(html.match(/<dd class="mt-1 text-corpo-denso/g)?.length ?? 0).toBe(1);
  });

  it('a lista tem o filete preto acima e o fino abaixo, e o nome acessível quando é dado', () => {
    const html = renderToStaticMarkup(<IndicadoresBackOffice itens={ITENS} rotulo="Resumo da frota" />);

    expect(html).toContain('border-t-preto');
    expect(html).toContain('aria-label="Resumo da frota"');
  });
});
