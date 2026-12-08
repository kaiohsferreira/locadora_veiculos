import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';
import { GaleriaVeiculoProposta } from './GaleriaVeiculoProposta';

const TITULO = 'Jeep Renegade';

function foto(numero: number, comMiniatura = true): FotoCapaVeiculo {
  return {
    url: `https://arquivo.test/${numero}.jpg`,
    urlMiniatura: comMiniatura ? `https://arquivo.test/${numero}-min.jpg` : null,
    expiraEm: '2026-12-07T12:00:00Z',
  };
}

function renderizar(parcial: Partial<Parameters<typeof GaleriaVeiculoProposta>[0]> & Pick<Parameters<typeof GaleriaVeiculoProposta>[0], 'fotos'>): string {
  return renderToStaticMarkup(
    <GaleriaVeiculoProposta titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} {...parcial} />,
  );
}

describe('GaleriaVeiculoProposta: miniaturas', () => {
  it('com 2 ou mais fotos, há uma grade com um botão por foto e aria-pressed verdadeiro só no primeiro', () => {
    const html = renderizar({ fotos: [foto(1), foto(2), foto(3)] });

    expect(html).toContain('<fieldset');
    expect(html).toContain('aria-label="Fotos do veículo"');
    expect(html).toContain('class="grid grid-cols-3 gap-2 sm:grid-cols-5"');
    expect(html.match(/<button /g)).toHaveLength(3);
    expect(html).toMatch(/<button [^>]*aria-label="Exibir foto 1"[^>]*aria-pressed="true"/);
    expect(html).toMatch(/<button [^>]*aria-label="Exibir foto 2"[^>]*aria-pressed="false"/);
    expect(html).toMatch(/<button [^>]*aria-label="Exibir foto 3"[^>]*aria-pressed="false"/);
    expect(html).toMatch(/<button type="button"/);
  });

  it('com 1 foto, não há grade nem botão', () => {
    const html = renderizar({ fotos: [foto(1)] });

    expect(html).not.toContain('<fieldset');
    expect(html).not.toContain('<button');
  });

  it('sem foto, não há grade nem botão e a foto grande vira o ícone de carro', () => {
    const html = renderizar({ fotos: [] });

    expect(html).not.toContain('<fieldset');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<img');
    expect(html).toContain('directions_car');
  });
});

describe('GaleriaVeiculoProposta: origem das imagens', () => {
  it('a foto grande usa a URL da foto e nunca a miniatura', () => {
    const html = renderizar({ fotos: [foto(1)] });

    expect(html).toContain('src="https://arquivo.test/1.jpg"');
    expect(html).not.toContain('1-min.jpg');
  });

  it('as miniaturas usam a miniatura quando existe e a URL quando não existe', () => {
    const html = renderizar({ fotos: [foto(1), foto(2, false)] });

    expect(html).toContain('src="https://arquivo.test/1-min.jpg"');
    expect(html).toContain('src="https://arquivo.test/2.jpg"');
    expect(html).toContain('src="https://arquivo.test/1.jpg"');
  });
});

describe('GaleriaVeiculoProposta: texto alternativo e sobre a foto', () => {
  it('com 1 foto ou nenhuma, o texto alternativo é marca e modelo, como hoje', () => {
    expect(renderizar({ fotos: [foto(1)] })).toContain(`alt="${TITULO}"`);
    const semFoto = renderizar({ fotos: [] });
    expect(semFoto).not.toContain('<img');
    expect(semFoto).toContain('directions_car');
    expect(semFoto).not.toContain('<fieldset');
  });

  it('com 2 ou mais fotos, o texto alternativo da foto grande numera a foto', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)] });

    expect(html).toContain(`alt="Foto 1 de ${TITULO}"`);
  });

  it('o conteúdo de sobreFoto é renderizado na galeria com 2 fotos (posição na árvore: no arquivo de clique)', () => {
    const html = renderizar({
      fotos: [foto(1), foto(2)],
      sobreFoto: <span data-testid="km-sobre-foto">30.000 km</span>,
    });

    expect(html).toContain('data-testid="km-sobre-foto">30.000 km</span>');
  });
});

describe('GaleriaVeiculoProposta: faixa de erro', () => {
  it('com erro, mostra a faixa com o texto abaixo da galeria', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)], erro: 'Uma foto não pôde ser carregada agora.' });

    expect(html).toContain('Uma foto não pôde ser carregada agora.');
    expect(html.indexOf('Uma foto não pôde ser carregada agora.')).toBeGreaterThan(html.indexOf('<fieldset'));
    expect(html).toContain('image_not_supported');
  });

  it('sem erro, não mostra faixa de erro', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)], erro: null });

    expect(html).not.toContain('image_not_supported');
  });
});
