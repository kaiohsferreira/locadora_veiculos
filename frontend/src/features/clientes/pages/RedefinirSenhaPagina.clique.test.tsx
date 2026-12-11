// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import RedefinirSenhaPagina from '@/features/clientes/pages/RedefinirSenhaPagina';
import {
  REDEFINICAO_CONFIRMACAO_DIFERENTE,
  REDEFINICAO_LINK_INVALIDO_TITULO,
  REDEFINICAO_SUCESSO,
} from '@/lib/mensagens';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import { SondaRota } from '@/test/SondaRota';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';

// A rede é trocada pela API de mentira: a página, o formulário e o hook de envio rodam de verdade.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_REDEFINIR = '/api/auth/redefinicao-senha';
const TOKEN = 'token-do-link-123';
const SENHA = 'Senha1234';

/** Visitante sem sessão: a página não precisa de usuário, só do contexto para o caso de já haver sessão. */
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

/** Monta a tela em /redefinir-senha e devolve a leitura do caminho atual (depois do sucesso vai para /entrar). */
function renderizarRedefinicao(): () => string {
  const cliente = criarClienteTeste();
  let caminho: string = CAMINHOS.redefinirSenha;
  render(
    <QueryClientProvider client={cliente}>
      <AvisoProvider>
        <SemSessao>
          <MemoryRouter initialEntries={[CAMINHOS.redefinirSenha]}>
            <SondaRota
              aoMudar={(novo) => {
                caminho = novo;
              }}
            />
            <Routes>
              <Route path={CAMINHOS.redefinirSenha} element={<RedefinirSenhaPagina />} />
            </Routes>
          </MemoryRouter>
        </SemSessao>
      </AvisoProvider>
    </QueryClientProvider>,
  );
  return () => caminho;
}

/** O token vem do fragmento do link: o teste põe o fragmento na barra antes de montar a tela. */
function definirLinkDoEmail(fragmento: string): void {
  window.history.replaceState(null, '', `${CAMINHOS.redefinirSenha}${fragmento}`);
}

async function preencherSenhas(usuario: UserEvent, novaSenha: string, confirmacao: string): Promise<void> {
  await usuario.type(screen.getByLabelText(/^Nova senha/), novaSenha);
  await usuario.type(screen.getByLabelText(/Confirmar nova senha/), confirmacao);
}

beforeEach(() => {
  definirLinkDoEmail('');
});

describe('RedefinirSenhaPagina (clique): link', () => {
  it('sem token no link, mostra o estado de link inválido e nenhum campo de senha', () => {
    renderizarRedefinicao();

    expect(screen.getByRole('heading', { name: REDEFINICAO_LINK_INVALIDO_TITULO })).toBeDefined();
    expect(screen.queryByLabelText(/^Nova senha/)).toBeNull();
  });
});

describe('RedefinirSenhaPagina (clique): envio', () => {
  it('senhas diferentes bloqueiam o envio: aparece a mensagem e a API não é chamada', async () => {
    definirLinkDoEmail(`#token=${TOKEN}`);
    definirRota('POST', CAMINHO_REDEFINIR, respondeCom(undefined));
    const usuario = userEvent.setup();
    renderizarRedefinicao();

    await preencherSenhas(usuario, SENHA, 'Senha9999');
    await usuario.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    expect(await screen.findByText(REDEFINICAO_CONFIRMACAO_DIFERENTE)).toBeDefined();
    expect(chamadasDe('POST', CAMINHO_REDEFINIR)).toHaveLength(0);
  });

  it('sucesso chama a API com o token do link e segue para /entrar com o aviso de senha redefinida', async () => {
    definirLinkDoEmail(`#token=${TOKEN}`);
    definirRota('POST', CAMINHO_REDEFINIR, respondeCom(undefined));
    const usuario = userEvent.setup();
    const caminho = renderizarRedefinicao();

    await preencherSenhas(usuario, SENHA, SENHA);
    await usuario.click(screen.getByRole('button', { name: 'Salvar nova senha' }));

    await waitFor(() => expect(caminho()).toBe(CAMINHOS.entrar));
    expect(chamadasDe('POST', CAMINHO_REDEFINIR)).toHaveLength(1);
    expect(chamadasDe('POST', CAMINHO_REDEFINIR)[0]?.corpo).toEqual({
      token: TOKEN,
      novaSenha: SENHA,
      confirmacaoSenha: SENHA,
    });
    expect(await screen.findByText(REDEFINICAO_SUCESSO)).toBeDefined();
  });
});
