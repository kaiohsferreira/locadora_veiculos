// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { RotaProtegida } from '@/routes/RotaProtegida';
import { CAMINHOS } from '@/routes/caminhos';
import { criarClienteTeste } from '@/test/clique';
import CheckoutReservaPagina from './CheckoutReservaPagina';

/** Sessão vazia: ninguém entrou. Com o desvio de desenvolvimento desligado, a rota protegida tem de redirecionar. */
const SEM_SESSAO: AutenticacaoContextoValor = {
  usuario: null,
  autenticado: false,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: () => false,
};

describe('Checkout da reserva sem sessão (rota protegida real)', () => {
  it('abre o checkout sem login: redireciona para a tela de entrar e não monta o checkout', () => {
    render(
      <QueryClientProvider client={criarClienteTeste()}>
        <AutenticacaoContexto.Provider value={SEM_SESSAO}>
          <MemoryRouter initialEntries={[CAMINHOS.checkoutReserva.replace(':veiculoId', '7')]}>
            <Routes>
              <Route element={<RotaProtegida perfisPermitidos={['cliente']} />}>
                <Route path={CAMINHOS.checkoutReserva} element={<CheckoutReservaPagina />} />
              </Route>
              <Route path={CAMINHOS.entrar} element={<p>Tela de entrar</p>} />
            </Routes>
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Tela de entrar')).toBeDefined();
    expect(screen.queryByRole('heading', { name: /Checkout da reserva/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Confirmar reserva/ })).toBeNull();
  });
});
