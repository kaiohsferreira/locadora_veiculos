// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { useEnviarPropostaCompra } from '@/features/vendas/hooks/useEnviarPropostaCompra';
import { useSimulacaoParcelamento } from '@/features/vendas/hooks/useSimulacaoParcelamento';
import { useVeiculoAVenda } from '@/features/vendas/hooks/useVeiculoAVenda';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { SimulacaoParcelamento, VeiculoAVendaDetalhe } from '@/types/vendas';
import PropostaCompraPagina from './PropostaCompraPagina';

// Nenhum teste chama a API: os hooks viram dublês.
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));
vi.mock('@/features/vendas/hooks/useVeiculoAVenda', () => ({ useVeiculoAVenda: vi.fn() }));
vi.mock('@/features/vendas/hooks/useSimulacaoParcelamento', () => ({ useSimulacaoParcelamento: vi.fn() }));
vi.mock('@/features/vendas/hooks/useEnviarPropostaCompra', () => ({ useEnviarPropostaCompra: vi.fn() }));

const VEICULO: VeiculoAVendaDetalhe = {
  idVeiculo: 4,
  marca: 'Jeep',
  modelo: 'Renegade',
  anoFabricacao: 2022,
  anoModelo: 2023,
  cor: 'Branco',
  kmAtual: 30000,
  categoriaNome: 'SUV',
  valorVenda: 10000,
  valorVendaStr: 'R$ 10.000,00',
  locadoraNomeFantasia: 'Locadora Um',
  locadoraCidade: 'Campinas',
  locadoraUf: 'SP',
  fotoCapa: null,
  erroFotoCapa: null,
  fotos: [],
} as unknown as VeiculoAVendaDetalhe;

// Simulação dos valores da tela (entrada zero, 12 parcelas): é a que libera o botão de envio.
const SIMULACAO: SimulacaoParcelamento = {
  idVeiculo: 4,
  valorVenda: 10000,
  valorVendaStr: 'R$ 10.000,00',
  valorEntrada: 0,
  valorEntradaStr: 'R$ 0,00',
  valorFinanciado: 10000,
  valorFinanciadoStr: 'R$ 10.000,00',
  numeroParcelas: 12,
  valorParcela: 833.33,
  valorParcelaStr: 'R$ 833,33',
  valorUltimaParcela: 833.37,
  valorUltimaParcelaStr: 'R$ 833,37',
};

function autenticacaoDeCliente(): AutenticacaoContextoValor {
  return {
    usuario: { nome: 'Maria', perfil: 'cliente' },
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  } as unknown as AutenticacaoContextoValor;
}

const envio = vi.fn();

beforeEach(() => {
  envio.mockReset();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  vi.mocked(useVeiculoAVenda).mockReturnValue({
    data: VEICULO,
    error: null,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useVeiculoAVenda>);
  vi.mocked(useSimulacaoParcelamento).mockReturnValue({
    data: SIMULACAO,
    error: null,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useSimulacaoParcelamento>);
  vi.mocked(useEnviarPropostaCompra).mockReturnValue({
    mutate: envio,
    isPending: false,
  } as unknown as ReturnType<typeof useEnviarPropostaCompra>);
});

afterEach(() => {
  cleanup();
});

describe('PropostaCompraPagina: enviar a proposta (clique)', () => {
  it('"Enviar proposta de compra" com a simulação pronta envia o veículo, a entrada e as parcelas da tela', async () => {
    const usuario = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/seminovos/4/proposta']}>
        <AutenticacaoContexto.Provider value={autenticacaoDeCliente()}>
          <AvisoProvider>
            <Routes>
              <Route path="/seminovos/:veiculoId/proposta" element={<PropostaCompraPagina />} />
            </Routes>
          </AvisoProvider>
        </AutenticacaoContexto.Provider>
      </MemoryRouter>,
    );

    const botao = screen.getByRole('button', { name: 'Enviar proposta de compra' });
    expect((botao as HTMLButtonElement).disabled).toBe(false);
    await usuario.click(botao);

    expect(envio).toHaveBeenCalledTimes(1);
    expect(envio.mock.calls[0][0]).toEqual({ idVeiculo: 4, valorEntrada: 0, numeroParcelas: 12 });
  });
});
