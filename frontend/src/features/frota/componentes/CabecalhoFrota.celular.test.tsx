import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { MENSAGEM_FROTA_ALTERNANCIA_LISTA, MENSAGEM_FROTA_BOTAO_CADASTRAR } from '@/lib/mensagens';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import { CabecalhoFrota } from './CabecalhoFrota';

// O cabeçalho só lê a locadora da URL e a equipe da sessão; a rede não entra neste teste (o cliente usa `window`).
vi.mock('@/api/client', () => ({ api: {} }));

const ADMINISTRADOR: UsuarioSessao = { nome: 'Marina Costa', perfil: 'funcionario', cargo: 'ADMINISTRADOR' };

function contextoCom(usuario: UsuarioSessao): AutenticacaoContextoValor {
  return {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
}

/** Renderiza o cabeçalho com a sessão do administrador (a alternância lê a locadora da URL e a equipe da sessão). */
function renderizar(podeCadastrar: boolean): string {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <AutenticacaoContexto.Provider value={contextoCom(ADMINISTRADOR)}>
        <MemoryRouter>
          <CabecalhoFrota podeCadastrar={podeCadastrar} />
        </MemoryRouter>
      </AutenticacaoContexto.Provider>
    </QueryClientProvider>,
  );
}

describe('CabecalhoFrota: o botão de cadastrar segue a permissão', () => {
  it('com podeCadastrar, o botão primário "Cadastrar novo veículo" aparece', () => {
    const html = renderizar(true);

    expect(html).toContain(MENSAGEM_FROTA_BOTAO_CADASTRAR);
    expect(html).toMatch(/<a[^>]*class="[^"]*bg-preto[^"]*"[^>]*>(?:(?!<\/a>)[\s\S])*Cadastrar novo veículo<\/a>/);
  });

  it('sem podeCadastrar, o botão não existe', () => {
    expect(renderizar(false)).not.toContain(MENSAGEM_FROTA_BOTAO_CADASTRAR);
  });

  it('com podeCadastrar, o botão vem depois da alternância no HTML', () => {
    const html = renderizar(true);
    const posicaoAlternancia = html.indexOf(MENSAGEM_FROTA_ALTERNANCIA_LISTA);
    const posicaoBotao = html.indexOf(MENSAGEM_FROTA_BOTAO_CADASTRAR);

    expect(posicaoAlternancia).toBeGreaterThan(-1);
    expect(posicaoBotao).toBeGreaterThan(-1);
    expect(posicaoAlternancia).toBeLessThan(posicaoBotao);
  });
});
