import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CartaoSecaoVeiculo } from './CartaoSecaoVeiculo';

describe('CartaoSecaoVeiculo', () => {
  it('mostra o título com o número, a etiqueta e o conteúdo, numa seção separada por uma linha fina (sem caixa)', () => {
    const html = renderToStaticMarkup(
      <CartaoSecaoVeiculo titulo="1. Identificação técnica do veículo" etiqueta="Dados obrigatórios">
        <p>conteúdo</p>
      </CartaoSecaoVeiculo>,
    );

    expect(html).toContain('<h2');
    expect(html).toContain('1. Identificação técnica do veículo');
    expect(html).toContain('Dados obrigatórios');
    expect(html).toContain('<p>conteúdo</p>');
    expect(html).toContain('border-t');
    expect(html).not.toContain('rounded-cartao');
    expect(html).not.toContain('bg-steel-alto');
  });

  it('usa o id informado na seção, para o índice de seções apontar para ela', () => {
    const html = renderToStaticMarkup(
      <CartaoSecaoVeiculo id="secao-tarifacao" titulo="T" etiqueta="E">
        <span />
      </CartaoSecaoVeiculo>,
    );

    expect(html).toContain('id="secao-tarifacao"');
  });

  it('a etiqueta fica no cabeçalho da seção, em texto apagado', () => {
    const html = renderToStaticMarkup(
      <CartaoSecaoVeiculo titulo="T" etiqueta="Auditoria contábil">
        <span />
      </CartaoSecaoVeiculo>,
    );

    expect(html).toMatch(/<span class="[^"]*text-texto-secundario[^"]*">Auditoria contábil<\/span>/);
  });
});
