import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';
import { GaleriaVeiculoProposta } from './GaleriaVeiculoProposta';

const TITULO = 'Jeep Renegade';

function foto(numero: number): FotoCapaVeiculo {
  return {
    url: `https://arquivo.test/${numero}.jpg`,
    urlMiniatura: `https://arquivo.test/${numero}-min.jpg`,
    expiraEm: '2026-12-07T12:00:00Z',
  };
}

function renderizar(parcial: Partial<Parameters<typeof GaleriaVeiculoProposta>[0]> & Pick<Parameters<typeof GaleriaVeiculoProposta>[0], 'fotos'>): string {
  return renderToStaticMarkup(
    <GaleriaVeiculoProposta titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} {...parcial} />,
  );
}

describe('GaleriaVeiculoProposta: carrossel com 2 ou mais fotos', () => {
  it('é um grupo carrossel com um slide por foto, numerados e com o rótulo da galeria', () => {
    const html = renderizar({ fotos: [foto(1), foto(2), foto(3)] });

    expect(html).toContain('<section aria-roledescription="carrossel" aria-label="Fotos do veículo"');
    expect(html.match(/aria-roledescription="slide"/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Foto 1 de Jeep Renegade"');
    expect(html).toContain('aria-label="Foto 3 de Jeep Renegade"');
  });

  it('a foto ativa fica visível e as outras ficam com aria-hidden e opacidade zero', () => {
    const html = renderizar({ fotos: [foto(1), foto(2), foto(3)] });

    expect(html.match(/aria-roledescription="slide" aria-label="[^"]*" aria-hidden="false"/g)).toHaveLength(1);
    expect(html.match(/aria-roledescription="slide" aria-label="[^"]*" aria-hidden="true"/g)).toHaveLength(2);
    expect(html.match(/opacity-100/g)).toHaveLength(1);
    expect(html.match(/opacity-0/g)).toHaveLength(2);
  });

  it('a troca é por esmaecimento de 0,55 s com a curva do protótipo, e some com prefers-reduced-motion', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)] });

    expect(html).toContain('transition-opacity duration-carrossel ease-carrossel motion-reduce:transition-none');
    // Os slides não deslizam: nenhuma classe de translação dentro de um slide.
    expect(html).not.toMatch(/aria-roledescription="slide"[^>]*class="[^"]*translate/);
  });

  it('tem setas com rótulo acessível, indicadores em pílula e o contador "1 / 3" em região viva', () => {
    const html = renderizar({ fotos: [foto(1), foto(2), foto(3)] });

    expect(html).toContain('aria-label="Foto anterior"');
    expect(html).toContain('aria-label="Próxima foto"');
    expect(html.match(/aria-label="Exibir foto \d"/g)).toHaveLength(3);
    expect(html).toMatch(/<p aria-live="polite"[^>]*>1 \/ 3<\/p>/);
  });

  it('o indicador da foto ativa é o mais largo e marcado com aria-current', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)] });

    expect(html).toMatch(/<button [^>]*aria-label="Exibir foto 1"[^>]*aria-current="true"/);
    // Protótipo `.pt` (22 x 44 px, barra 10 x 6) e `.pt.on` (44 px, barra 36 px branca).
    expect(html).toMatch(/<button [^>]*aria-label="Exibir foto 1"[^>]*class="[^"]*w-11[^"]*"/);
    expect(html).toMatch(/<span aria-hidden="true" class="h-1\.5 rounded-indicador[^"]*w-9 bg-branco"/);
    expect(html).toMatch(/<button [^>]*aria-label="Exibir foto 2"[^>]*class="[^"]*w-\[22px\][^"]*"/);
    expect(html).toMatch(/<span aria-hidden="true" class="h-1\.5 rounded-indicador[^"]*w-2\.5 bg-texto-secundario/);
  });

  it('os indicadores ficam à esquerda; à direita vêm o contador, a anterior e a próxima', () => {
    const html = renderizar({ fotos: [foto(1), foto(2), foto(3)] });

    const indicador = html.indexOf('aria-label="Exibir foto 1"');
    const contador = html.indexOf('aria-live="polite"');
    const anterior = html.indexOf('aria-label="Foto anterior"');
    const proxima = html.indexOf('aria-label="Próxima foto"');

    expect(indicador).toBeLessThan(contador);
    expect(contador).toBeLessThan(anterior);
    expect(anterior).toBeLessThan(proxima);
  });

  it('as setas são escuras e com borda do protótipo, e o contador usa o cinza claro sobre preto', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)] });

    expect(html).toMatch(/class="[^"]*h-11 w-11[^"]*rounded-bloco border border-preto-borda bg-preto-superficie text-branco/);
    expect(html).toMatch(/<p aria-live="polite" class="[^"]*text-sobre-preto-secundario/);
    expect(html).not.toMatch(/bg-linha-cinza|text-texto-secundario"[^>]*>1 \//);
  });
});

describe('GaleriaVeiculoProposta: uma foto ou nenhuma', () => {
  it('com 1 foto, não há setas, indicadores nem contador', () => {
    const html = renderizar({ fotos: [foto(1)] });

    expect(html).not.toContain('aria-label="Foto anterior"');
    expect(html).not.toContain('aria-label="Próxima foto"');
    expect(html).not.toContain('aria-label="Exibir foto');
    expect(html).not.toContain('aria-live="polite"');
    expect(html).not.toContain('<button');
  });

  it('sem foto, há um único slide com o ícone de carro e nenhum controle', () => {
    const html = renderizar({ fotos: [] });

    expect(html.match(/aria-roledescription="slide"/g)).toHaveLength(1);
    expect(html).not.toContain('<button');
    expect(html).not.toContain('<img');
    expect(html).toContain('directions_car');
  });
});

describe('GaleriaVeiculoProposta: origem das imagens', () => {
  it('a foto grande usa a URL da foto e nunca a miniatura', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)] });

    expect(html).toContain('src="https://arquivo.test/1.jpg"');
    expect(html).not.toContain('-min.jpg');
  });
});

describe('GaleriaVeiculoProposta: sobreFoto e faixa de erro', () => {
  it('o conteúdo de sobreFoto aparece dentro do palco', () => {
    const html = renderizar({
      fotos: [foto(1), foto(2)],
      sobreFoto: <span data-testid="km-sobre-foto">30.000 km</span>,
    });

    expect(html).toContain('data-testid="km-sobre-foto">30.000 km</span>');
    expect(html.indexOf('km-sobre-foto')).toBeLessThan(html.indexOf('aria-label="Exibir foto 1"'));
  });

  it('com erro, mostra a faixa com o texto abaixo do carrossel', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)], erro: 'Uma foto não pôde ser carregada agora.' });

    expect(html).toContain('Uma foto não pôde ser carregada agora.');
    expect(html.indexOf('Uma foto não pôde ser carregada agora.')).toBeGreaterThan(html.indexOf('aria-live="polite"'));
    expect(html).toContain('image_not_supported');
  });

  it('sem erro, não mostra faixa de erro', () => {
    const html = renderizar({ fotos: [foto(1), foto(2)], erro: null });

    expect(html).not.toContain('image_not_supported');
  });
});
