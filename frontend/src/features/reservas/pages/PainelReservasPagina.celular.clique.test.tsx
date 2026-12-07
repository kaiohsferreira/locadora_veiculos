// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';
import PainelReservasPagina from './PainelReservasPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_HOJE = '/api/painel-operacional/hoje';

const RESERVA: ItemPainelOperacional = {
  origem: 'RESERVA',
  idReserva: 12,
  idLocacao: null,
  codigoReserva: 'AV-00042',
  dataHora: '30/11/2026 00:00',
  status: 'CONFIRMADA',
  idCliente: 1,
  nomeCliente: 'Ana Pereira',
  cpfMascarado: null,
  idVeiculo: 3,
  placa: 'BRA2E19',
  marca: 'Jeep',
  modelo: 'Renegade',
  categoriaVeiculo: 'SUV Médio',
  vistoriaPendente: null,
};

function resposta(): RespostaPainelOperacionalHoje {
  return {
    data: '2026-11-30',
    dataStr: '30/11/2026',
    retiradas: [RESERVA],
    devolucoes: [],
    taxaOcupacaoPercentual: 0,
    veiculosLocados: 0,
    totalVeiculos: 0,
    devolucoesConcluidasHoje: 0,
    vistoriasPendentes: 0,
  };
}

/** A grade da fila e das devoluções: a primeira com as classes `grid gap-6` (a mesma que o teste antigo acha). */
function grade(): Element | null {
  return document.querySelector('.grid.gap-6');
}

describe('tela 15 no celular: a grade tem uma coluna abaixo de 1280 px', () => {
  it('a grade tem grid-cols-1 (uma coluna) e xl:grid-cols-12 (duas colunas a partir de xl)', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta()));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Ana Pereira');

    const alvo = grade();
    expect(alvo).not.toBeNull();
    expect(alvo?.classList.contains('grid-cols-1')).toBe(true);
    expect(alvo?.classList.contains('xl:grid-cols-12')).toBe(true);
  });

  it('a grade não tem lg:grid-cols-12: a divisão em duas colunas não começa em lg', async () => {
    definirRota('GET', CAMINHO_HOJE, respondeCom(resposta()));
    renderizarComoFuncionario(<PainelReservasPagina />, { cargo: 'ATENDENTE', rota: CAMINHOS.reservas });
    await screen.findByText('Ana Pereira');

    const alvo = grade();
    expect(alvo).not.toBeNull();
    expect(alvo?.classList.contains('lg:grid-cols-12')).toBe(false);
  });
});
