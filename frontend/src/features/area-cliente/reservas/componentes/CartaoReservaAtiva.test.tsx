import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AvisoProvider } from '@/components/ui';
import { CartaoReservaAtiva } from '@/features/area-cliente/reservas/componentes/CartaoReservaAtiva';
import { RESERVA_ATIVA, RESERVA_CONFIRMADA, RESERVA_HISTORICO } from '@/features/area-cliente/reservas/fixturasReservas';
import { MENSAGEM_RESERVAS_RETIRADA, MENSAGEM_RESERVAS_DEVOLUCAO } from '@/lib/mensagensReservas';
import type { ReservaCliente } from '@/types/reservas';

function renderizar(reserva: ReservaCliente = RESERVA_ATIVA): string {
  return renderToStaticMarkup(
    <AvisoProvider>
      <CartaoReservaAtiva reserva={reserva} nomeCondutor="Marina Costa" aoCancelar={vi.fn()} />
    </AvisoProvider>,
  );
}

describe('CartaoReservaAtiva (Reservas.html)', () => {
  it('mostra o código, o veículo, a legenda com ano do modelo e cor, e a situação', () => {
    const html = renderizar();
    expect(html).toContain('AV-00042');
    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('ano do modelo 2025');
    expect(html).toContain('Ativa</span>');
    expect(html).toContain('Copiar código');
  });

  it('a ordem do conteúdo principal: código, veículo, roteiro e, na coluna da direita, condutor e valor', () => {
    const html = renderizar();
    const posicoes = [
      html.indexOf('Longitude</h2>'),
      html.indexOf('Código da reserva'),
      html.indexOf('AV-00042'),
      html.indexOf('Roteiro da reserva'),
      html.indexOf('Condutor'),
      html.indexOf('Valor estimado'),
      html.indexOf('Cancelar reserva'),
    ];
    for (const posicao of posicoes) expect(posicao).toBeGreaterThan(-1);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
  });

  it('o roteiro traz retirada e devolução, com a locadora e o link "Como chegar" na retirada', () => {
    const html = renderizar();
    expect(html).toContain(MENSAGEM_RESERVAS_RETIRADA);
    expect(html).toContain(MENSAGEM_RESERVAS_DEVOLUCAO);
    expect(html).toContain('Locadora Centro');
    const link = html.match(/<a [^>]*>[\s\S]*?<\/a>/)?.[0] ?? '';
    expect(link).toContain('Como chegar');
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noreferrer"');
    expect(link).toContain('abre o mapa em outra aba');
  });

  it('a diária e o total aparecem como no protótipo: "4 diárias × R$ ..." e o valor estimado', () => {
    // O Intl põe espaço não separável (U+00A0) entre "R$" e o valor; o teste normaliza para espaço comum.
    const html = renderizar().replace(/ /g, ' ');
    expect(html).toContain('4 diárias × R$ 286,54');
    expect(html).toContain('Valor estimado');
    expect(html).toContain('R$ 1.146,16');
  });

  it('o condutor e a data de criação aparecem no cartão', () => {
    const html = renderizar();
    expect(html).toContain('Marina Costa');
    expect(html).toContain('Titular da reserva');
    expect(html).toContain('Criada em 02/11/2026 14:22');
  });

  it('a única ação do cartão é o cancelamento da reserva ativa ou confirmada', () => {
    expect(renderizar(RESERVA_ATIVA)).toContain('Cancelar reserva');
    expect(renderizar(RESERVA_CONFIRMADA)).toContain('Cancelar reserva');
  });

  it('reserva cancelada no histórico não mostra o botão de cancelamento', () => {
    expect(renderizar(RESERVA_HISTORICO)).not.toContain('Cancelar reserva');
  });

  it('sem foto de capa: a caixa com o ícone de carro e nenhuma imagem', () => {
    const html = renderizar({ ...RESERVA_ATIVA, fotoCapa: null });
    expect(html).toContain('directions_car');
    expect(html).not.toContain('<img');
  });

  it('a foto de capa aparece com a descrição "marca e modelo" como texto alternativo', () => {
    const html = renderizar({
      ...RESERVA_ATIVA,
      fotoCapa: { url: 'https://armazenamento.exemplo/foto.jpg', urlMiniatura: null, expiraEm: '2026-11-16T21:15:00' },
    });
    expect(html).toContain('src="https://armazenamento.exemplo/foto.jpg"');
    expect(html).toContain('alt="Jeep Renegade Longitude"');
  });
});
