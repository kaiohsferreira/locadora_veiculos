// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import VincularGooglePagina from '@/features/clientes/pages/VincularGooglePagina';
import { guardarCredencialGoogle, limparCredencialGoogle } from '@/lib/credencialGoogle';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import { SondaRota } from '@/test/SondaRota';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import type { RespostaLogin } from '@/types/autenticacao';

// A rede é trocada pela API de mentira: a página, o formulário e o hook de vínculo rodam de verdade.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VINCULO = '/api/auth/google/vinculo';
const CREDENCIAL = 'credencial-do-google-123';
const CPF_FORMATADO = '529.982.247-25';
const CPF_DIGITOS = '52998224725';
const SENHA = 'Senha1234';

function respostaLogin(): RespostaLogin {
  return {
    token: 'token-de-teste',
    tipoToken: 'Bearer',
    expiraEm: '2099-01-01T00:00:00.000Z',
    expiraEmStr: '01/01/2099 00:00',
    perfil: 'CLIENTE',
    idUsuario: 7,
    nome: 'Mariana Carvalho',
  };
}

/** Visitante sem sessão aberta: o vínculo é o que abre a sessão, então o contexto não tem usuário no início. */
function SemSessao({ children }: { children: ReactNode }) {
  const valor: AutenticacaoContextoValor = {
    usuario: null,
    autenticado: false,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => false,
  };
  return <AutenticacaoContexto.Provider value={valor}>{children}</AutenticacaoContexto.Provider>;
}

/** Monta a tela com a credencial do Google já guardada (como no login com Google) e devolve o caminho atual. */
function renderizarVinculo(): () => string {
  guardarCredencialGoogle({ credencial: CREDENCIAL, lembrar: false, nome: 'Mariana', email: 'mariana@gmail.com' });
  const cliente = criarClienteTeste();
  let caminho: string = CAMINHOS.vincularGoogle;
  render(
    <QueryClientProvider client={cliente}>
      <AvisoProvider>
        <SemSessao>
          <MemoryRouter initialEntries={[CAMINHOS.vincularGoogle]}>
            <SondaRota
              aoMudar={(novo) => {
                caminho = novo;
              }}
            />
            <Routes>
              <Route path={CAMINHOS.vincularGoogle} element={<VincularGooglePagina />} />
            </Routes>
          </MemoryRouter>
        </SemSessao>
      </AvisoProvider>
    </QueryClientProvider>,
  );
  return () => caminho;
}

async function preencherCpfESenha(usuario: UserEvent): Promise<void> {
  await usuario.type(screen.getByLabelText(/CPF cadastrado/), CPF_FORMATADO);
  await usuario.type(screen.getByLabelText(/Senha de acesso/), SENHA);
}

afterEach(() => {
  limparCredencialGoogle();
});

describe('VincularGooglePagina (clique): envio do vínculo', () => {
  it('envio manda a credencial do Google, CPF só com dígitos e a senha, e entra no destino do cliente', async () => {
    definirRota('POST', CAMINHO_VINCULO, respondeCom(respostaLogin()));
    const usuario = userEvent.setup();
    const caminho = renderizarVinculo();

    await preencherCpfESenha(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Vincular e entrar' }));

    await waitFor(() => expect(caminho()).toBe(CAMINHOS.inicio));
    expect(chamadasDe('POST', CAMINHO_VINCULO)).toHaveLength(1);
    expect(chamadasDe('POST', CAMINHO_VINCULO)[0]?.corpo).toEqual({
      credencial: CREDENCIAL,
      cpf: CPF_DIGITOS,
      senha: SENHA,
      lembrar: false,
    });
  });

  it('erro de conta já vinculada (409) mostra o alerta com a mensagem e oferece voltar ao login', async () => {
    const mensagem = 'Esta conta Google já está vinculada a outro cadastro.';
    definirRota('POST', CAMINHO_VINCULO, falhaCom(409, mensagem));
    const usuario = userEvent.setup();
    renderizarVinculo();

    await preencherCpfESenha(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Vincular e entrar' }));

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.getByRole('alert').textContent).toContain(mensagem);
    expect(screen.getByRole('link', { name: 'Voltar ao login' })).toBeDefined();
  });
});
