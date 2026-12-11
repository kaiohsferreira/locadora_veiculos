// @vitest-environment jsdom
import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import AcessoPortalPagina from '@/features/clientes/pages/AcessoPortalPagina';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import { SondaRota } from '@/test/SondaRota';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import type { RespostaLogin, UsuarioSessao } from '@/types/autenticacao';

// A rede é trocada pela API de mentira: a página, o formulário e o hook de login rodam de verdade.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LOGIN = '/api/auth/login';
const CAMINHO_CONFIGURACAO_GOOGLE = '/api/auth/google/configuracao';
const CPF_FORMATADO = '529.982.247-25';
const CPF_DIGITOS = '52998224725';
const SENHA = 'Senha1234';

/** Google desligado: o bloco não aparece e não há chamada extra além da configuração. */
const GOOGLE_DESLIGADO = { habilitado: false, modoTeste: false, clientId: null };

function respostaLogin(perfil: 'CLIENTE' | 'FUNCIONARIO'): RespostaLogin {
  return {
    token: 'token-de-teste',
    tipoToken: 'Bearer',
    expiraEm: '2099-01-01T00:00:00.000Z',
    expiraEmStr: '01/01/2099 00:00',
    perfil,
    idUsuario: 7,
    nome: 'Mariana Carvalho',
    cargo: perfil === 'FUNCIONARIO' ? 'ATENDENTE' : null,
  };
}

/** Sessão de verdade para a tela: `entrar` abre o usuário e a página redireciona, como no app. */
function SessaoDeTeste({ inicial, children }: { inicial: UsuarioSessao | null; children: ReactNode }) {
  const [usuario, definirUsuario] = useState<UsuarioSessao | null>(inicial);
  const valor: AutenticacaoContextoValor = {
    usuario,
    autenticado: usuario !== null,
    autenticacaoIgnorada: false,
    entrar: (_token, novoUsuario) => definirUsuario(novoUsuario),
    sair: () => definirUsuario(null),
    possuiPerfil: (perfis) => usuario !== null && perfis.includes(usuario.perfil),
  };
  return <AutenticacaoContexto.Provider value={valor}>{children}</AutenticacaoContexto.Provider>;
}

interface OpcoesTela {
  /** `location.state` da entrada em /entrar (ex.: { de: '/minhas-locacoes' }). */
  estado?: unknown;
  /** Sessão já aberta antes da tela. */
  sessao?: UsuarioSessao | null;
}

/** Monta a tela em /entrar e devolve a leitura do caminho atual da navegação. */
function renderizarAcesso({ estado, sessao = null }: OpcoesTela = {}): () => string {
  const cliente = criarClienteTeste();
  let caminho: string = CAMINHOS.entrar;
  render(
    <QueryClientProvider client={cliente}>
      <AvisoProvider>
        <SessaoDeTeste inicial={sessao}>
          <MemoryRouter initialEntries={[{ pathname: CAMINHOS.entrar, state: estado }]}>
            <SondaRota
              aoMudar={(novo) => {
                caminho = novo;
              }}
            />
            <Routes>
              <Route path={CAMINHOS.entrar} element={<AcessoPortalPagina />} />
            </Routes>
          </MemoryRouter>
        </SessaoDeTeste>
      </AvisoProvider>
    </QueryClientProvider>,
  );
  return () => caminho;
}

async function preencherCpfESenha(usuario: UserEvent): Promise<void> {
  await usuario.type(screen.getByLabelText(/CPF cadastrado/), CPF_FORMATADO);
  await usuario.type(screen.getByLabelText(/Senha de acesso/), SENHA);
}

describe('AcessoPortalPagina (clique): envio do login', () => {
  it('cliente: manda CPF só com dígitos, senha e perfil CLIENTE, com lembrar marcado', async () => {
    definirRota('GET', CAMINHO_CONFIGURACAO_GOOGLE, respondeCom(GOOGLE_DESLIGADO));
    definirRota('POST', CAMINHO_LOGIN, respondeCom(respostaLogin('CLIENTE')));
    const usuario = userEvent.setup();
    renderizarAcesso();

    await preencherCpfESenha(usuario);
    await usuario.click(screen.getByRole('checkbox', { name: /Lembrar de mim/ }));
    await usuario.click(screen.getByRole('button', { name: 'Entrar na conta' }));

    await waitFor(() => expect(chamadasDe('POST', CAMINHO_LOGIN)).toHaveLength(1));
    expect(chamadasDe('POST', CAMINHO_LOGIN)[0]?.corpo).toEqual({
      perfil: 'CLIENTE',
      cpf: CPF_DIGITOS,
      senha: SENHA,
      lembrar: true,
    });
  });

  it('equipe: escolher o segmento Equipe manda perfil FUNCIONARIO, e sem marcar lembrar vai lembrar false', async () => {
    definirRota('GET', CAMINHO_CONFIGURACAO_GOOGLE, respondeCom(GOOGLE_DESLIGADO));
    definirRota('POST', CAMINHO_LOGIN, respondeCom(respostaLogin('FUNCIONARIO')));
    const usuario = userEvent.setup();
    renderizarAcesso();

    await usuario.click(screen.getByRole('radio', { name: 'Equipe' }));
    await preencherCpfESenha(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Entrar na conta' }));

    await waitFor(() => expect(chamadasDe('POST', CAMINHO_LOGIN)).toHaveLength(1));
    expect(chamadasDe('POST', CAMINHO_LOGIN)[0]?.corpo).toEqual({
      perfil: 'FUNCIONARIO',
      cpf: CPF_DIGITOS,
      senha: SENHA,
      lembrar: false,
    });
  });

  it('erro 401: mostra a mensagem de credencial no alerta e limpa a senha', async () => {
    definirRota('GET', CAMINHO_CONFIGURACAO_GOOGLE, respondeCom(GOOGLE_DESLIGADO));
    definirRota('POST', CAMINHO_LOGIN, falhaCom(401, 'CPF ou senha inválidos.'));
    const usuario = userEvent.setup();
    renderizarAcesso();

    await preencherCpfESenha(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Entrar na conta' }));

    expect(await screen.findByText('CPF ou senha inválidos.')).toBeDefined();
    expect(screen.getByRole('alert').textContent).toContain('CPF ou senha inválidos.');
    expect((screen.getByLabelText(/Senha de acesso/) as HTMLInputElement).value).toBe('');
  });
});

describe('AcessoPortalPagina (clique): redirecionamento', () => {
  it('usuário de cliente já logado que abre /entrar vai para o início', async () => {
    definirRota('GET', CAMINHO_CONFIGURACAO_GOOGLE, respondeCom(GOOGLE_DESLIGADO));
    const caminho = renderizarAcesso({
      sessao: { nome: 'Mariana', perfil: 'cliente', idUsuario: 7 },
    });

    await waitFor(() => expect(caminho()).toBe(CAMINHOS.inicio));
    expect(screen.queryByLabelText(/CPF cadastrado/)).toBeNull();
  });

  it('depois do login, cliente volta para a página de origem (location.state.de)', async () => {
    definirRota('GET', CAMINHO_CONFIGURACAO_GOOGLE, respondeCom(GOOGLE_DESLIGADO));
    definirRota('POST', CAMINHO_LOGIN, respondeCom(respostaLogin('CLIENTE')));
    const usuario = userEvent.setup();
    const caminho = renderizarAcesso({ estado: { de: CAMINHOS.minhasLocacoes } });

    await preencherCpfESenha(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Entrar na conta' }));

    await waitFor(() => expect(caminho()).toBe(CAMINHOS.minhasLocacoes));
  });

  it('depois do login, cliente com origem do back office não entra lá e cai no início', async () => {
    definirRota('GET', CAMINHO_CONFIGURACAO_GOOGLE, respondeCom(GOOGLE_DESLIGADO));
    definirRota('POST', CAMINHO_LOGIN, respondeCom(respostaLogin('CLIENTE')));
    const usuario = userEvent.setup();
    const caminho = renderizarAcesso({ estado: { de: CAMINHOS.backOffice } });

    await preencherCpfESenha(usuario);
    await usuario.click(screen.getByRole('button', { name: 'Entrar na conta' }));

    await waitFor(() => expect(caminho()).toBe(CAMINHOS.inicio));
  });
});
