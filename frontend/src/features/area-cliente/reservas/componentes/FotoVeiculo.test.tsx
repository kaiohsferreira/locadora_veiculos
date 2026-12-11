import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FotoVeiculo } from '@/features/area-cliente/reservas/componentes/FotoVeiculo';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';

const URL_ASSINADA = 'https://armazenamento.exemplo/bucket/veiculos/7/fotos/abc.jpg?assinatura=teste';
const URL_MINIATURA = 'https://armazenamento.exemplo/bucket/veiculos/7/fotos/abc-mini.jpg?assinatura=teste';

const CAPA: FotoCapaVeiculo = {
  url: URL_ASSINADA,
  urlMiniatura: null,
  expiraEm: '2026-11-16T21:15:00.0000000+00:00',
};

describe('FotoVeiculo (caixa da foto do cartão)', () => {
  it('com foto de capa: mostra a imagem com a descrição como texto alternativo e sem o ícone de carro', () => {
    const html = renderToStaticMarkup(<FotoVeiculo fotoCapa={CAPA} descricao="Jeep Renegade Longitude" />);
    expect(html).toContain(`src="${URL_ASSINADA}"`);
    expect(html).toContain('alt="Jeep Renegade Longitude"');
    expect(html).not.toContain('directions_car');
  });

  it('a miniatura, quando existir, é a que a tela usa (regra de urlDaImagem)', () => {
    const html = renderToStaticMarkup(
      <FotoVeiculo fotoCapa={{ ...CAPA, urlMiniatura: URL_MINIATURA }} descricao="Jeep Renegade Longitude" />,
    );
    expect(html).toContain(`src="${URL_MINIATURA}"`);
    expect(html).not.toContain(`src="${URL_ASSINADA}"`);
  });

  it('sem foto cadastrada (capa nula): caixa com o ícone de carro e nenhuma imagem', () => {
    const html = renderToStaticMarkup(<FotoVeiculo fotoCapa={null} descricao="Jeep Renegade Longitude" />);
    expect(html).toContain('directions_car');
    expect(html).not.toContain('<img');
  });

  it('resposta antiga, sem o campo fotoCapa: a mesma caixa com o ícone de carro', () => {
    const html = renderToStaticMarkup(<FotoVeiculo descricao="Jeep Renegade Longitude" />);
    expect(html).toContain('directions_car');
    expect(html).not.toContain('<img');
  });

  it('a caixa usa o fundo padrão (bg-cinza-medio) e, quando pedido, a classe de fundo da tela', () => {
    const padrao = renderToStaticMarkup(<FotoVeiculo fotoCapa={null} descricao="Jeep Renegade Longitude" />);
    expect(padrao).toContain('bg-cinza-medio');
    const pedido = renderToStaticMarkup(
      <FotoVeiculo fotoCapa={null} descricao="Jeep Renegade Longitude" classeFundo="bg-cinza-faixa" />,
    );
    expect(pedido).toContain('bg-cinza-faixa');
    expect(pedido).not.toContain('bg-cinza-medio');
  });

  it('a URL assinada só aparece no src da imagem: nunca em atributo de dados', () => {
    const html = renderToStaticMarkup(<FotoVeiculo fotoCapa={CAPA} descricao="Jeep Renegade Longitude" />);
    expect(html).not.toMatch(/data-[\w-]*="[^"]*https?:/);
    expect(html.split(URL_ASSINADA).length - 1).toBe(1);
  });
});
