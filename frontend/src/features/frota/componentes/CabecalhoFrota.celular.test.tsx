import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { MENSAGEM_FROTA_ALTERNANCIA_LISTA, MENSAGEM_FROTA_BOTAO_CADASTRAR } from '@/lib/mensagens';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import { CabecalhoFrota } from './CabecalhoFrota';

// O cabeçalho só lê a locadora da URL e a equipe da sessão; a rede não entra neste teste de classe (o cliente usa `window`).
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

/** Lista de classes do primeiro elemento `<div>` que tem `self-start` (o grupo do topo, à direita). */
function classesDoGrupoDoTopo(html: string): string[] {
  const achou = /<div class="([^"]*self-start[^"]*)"/.exec(html);
  return (achou?.[1] ?? '').split(' ').filter(Boolean);
}

describe('CabecalhoFrota no celular: o grupo do topo quebra de linha quando não cabe', () => {
  it('com podeCadastrar, o grupo tem flex-wrap e mantém as classes de antes', () => {
    const classes = classesDoGrupoDoTopo(renderizar(true));

    expect(classes).toEqual(expect.arrayContaining(['flex', 'flex-wrap', 'shrink-0', 'items-center', 'gap-2', 'self-start', 'md:self-auto']));
  });

  it('sem podeCadastrar, o botão não existe e o grupo tem as mesmas classes', () => {
    const html = renderizar(false);

    expect(html).not.toContain(MENSAGEM_FROTA_BOTAO_CADASTRAR);
    expect(classesDoGrupoDoTopo(html)).toEqual(classesDoGrupoDoTopo(renderizar(true)));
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
