// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RecuperarSenhaPagina from '@/features/clientes/pages/RecuperarSenhaPagina';
import { RECUPERACAO_CONFIRMACAO_MENSAGEM, RECUPERACAO_CONFIRMACAO_TITULO } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';

// A rede é trocada pela API de mentira: a página, o formulário e o hook de envio rodam de verdade.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_SOLICITAR = '/api/auth/recuperacao-senha';
const CPF_FORMATADO = '529.982.247-25';
const CPF_DIGITOS = '52998224725';

function renderizarRecuperacao(): void {
  const cliente = criarClienteTeste();
  render(
    <QueryClientProvider client={cliente}>
      <MemoryRouter initialEntries={[CAMINHOS.recuperarSenha]}>
        <Routes>
          <Route path={CAMINHOS.recuperarSenha} element={<RecuperarSenhaPagina />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RecuperarSenhaPagina (clique): pedido do link', () => {
  it('envio com CPF válido chama a API com perfil e CPF só com dígitos, e mostra a confirmação', async () => {
    definirRota('POST', CAMINHO_SOLICITAR, respondeCom({}));
    const usuario = userEvent.setup();
    renderizarRecuperacao();

    await usuario.type(screen.getByLabelText(/CPF cadastrado/), CPF_FORMATADO);
    await usuario.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(await screen.findByRole('heading', { name: RECUPERACAO_CONFIRMACAO_TITULO })).toBeDefined();
    expect(screen.getByText(RECUPERACAO_CONFIRMACAO_MENSAGEM)).toBeDefined();
    expect(chamadasDe('POST', CAMINHO_SOLICITAR)).toHaveLength(1);
    expect(chamadasDe('POST', CAMINHO_SOLICITAR)[0]?.corpo).toEqual({ perfil: 'CLIENTE', cpf: CPF_DIGITOS });
  });

  it('erro do pedido (429) mostra o alerta com a mensagem e não mostra a confirmação', async () => {
    const mensagem = 'Muitas tentativas. Aguarde alguns minutos.';
    definirRota('POST', CAMINHO_SOLICITAR, falhaCom(429, mensagem));
    const usuario = userEvent.setup();
    renderizarRecuperacao();

    await usuario.type(screen.getByLabelText(/CPF cadastrado/), CPF_FORMATADO);
    await usuario.click(screen.getByRole('button', { name: 'Enviar instruções' }));

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.getByRole('alert').textContent).toContain(mensagem);
    expect(screen.queryByText(RECUPERACAO_CONFIRMACAO_MENSAGEM)).toBeNull();
    expect(screen.getByRole('button', { name: 'Enviar instruções' })).toBeDefined();
  });
});
