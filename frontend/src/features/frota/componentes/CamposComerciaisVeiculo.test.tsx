import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { valoresIniciaisCadastro } from '@/lib/conversaoVeiculo';
import { CamposComerciaisVeiculo } from './CamposComerciaisVeiculo';

function renderizar(): string {
  return renderToStaticMarkup(
    <CamposComerciaisVeiculo valores={valoresIniciaisCadastro()} erros={{}} aoMudar={() => undefined} />,
  );
}

describe('CamposComerciaisVeiculo', () => {
  it('mostra a seção "2. Parâmetros comerciais e tarifação", a etiqueta "Matriz de receita" e os dois valores, em ordem', () => {
    const html = renderizar();
    const ordem = [
      '2. Parâmetros comerciais e tarifação',
      'Matriz de receita',
      'Valor base da diária (locação)',
      'Valor de referência seminovos (desmobilização)',
    ];

    let posicaoAnterior = -1;
    for (const texto of ordem) {
      const posicao = html.indexOf(texto);
      expect(posicao, texto).toBeGreaterThan(posicaoAnterior);
      posicaoAnterior = posicao;
    }
  });

  it('diária e valor de seminovo com prefixo "R$" e a máscara de valor em reais', () => {
    const html = renderizar();

    expect(html.match(/>R\$<\/span>/g)).toHaveLength(2);
    expect(html).toContain('inputMode="decimal"');
  });

  it('categoria e status ficam na seção 1, não aqui', () => {
    const html = renderizar();

    expect(html).not.toContain('Grupo operacional / categoria');
    expect(html).not.toContain('Status inicial de entrada');
  });

  it('não tem os textos de tarifa, FIPE nem o cartão de telemetria do protótipo (decisão 5)', () => {
    const html = renderizar();

    expect(html).not.toContain('Tarifa padrão balcão');
    expect(html).not.toContain('Tabela FIPE');
    expect(html).not.toContain('Rastreador e Telemetria');
  });
});
