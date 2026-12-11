// @vitest-environment jsdom
import { lazy, type ComponentType } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { ACESSO_MARCA_ROTULO_LINK, ACESSO_PULAR_CONTEUDO, MENSAGEM_CARREGANDO, mensagemRodapeAcesso } from '@/lib/mensagens';
import { LayoutAcesso } from './LayoutAcesso';

afterEach(cleanup);

const sessaoVisitante: AutenticacaoContextoValor = {
  usuario: null,
  autenticado: false,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: () => false,
};

function renderizar(): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={sessaoVisitante}>
      <MemoryRouter initialEntries={['/entrar']}>
        <Routes>
          <Route element={<LayoutAcesso />}>
            <Route path="/entrar" element={<p>conteudo da tela</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

describe('LayoutAcesso (telas sobre a garagem)', () => {
  it('põe a foto da garagem como decorativa, sem texto alternativo', () => {
    const html = renderizar();

    expect(html).toMatch(/<img[^>]*alt=""[^>]*aria-hidden="true"/);
    expect(html).toContain('motion-safe:animate-assentar');
  });

  it('mantém o link para pular ao conteúdo e a marca que leva ao início', () => {
    const html = renderizar();

    expect(html).toContain(ACESSO_PULAR_CONTEUDO);
    expect(html).toContain('href="#conteudo"');
    expect(html).toContain(`aria-label="${ACESSO_MARCA_ROTULO_LINK}"`);
  });

  it('renderiza a tela filha dentro de main e mostra o rodapé do protótipo', () => {
    const html = renderizar();

    expect(html).toContain('<main id="conteudo"');
    expect(html).toContain('conteudo da tela');
    expect(html).toContain(mensagemRodapeAcesso(new Date().getFullYear()));
  });

  it('a raiz do layout põe o anel de foco sobre preto nos links e campos de dentro (variante [&_:focus-visible])', () => {
    const html = renderizar();

    // A raiz é o primeiro elemento do HTML: a classe tem de estar nela, não em um filho. O `&` sai escapado (`&amp;`) no render do servidor.
    expect(html).toMatch(/^<div class="[^"]*\[&(?:amp;)?_:focus-visible\]:outline-acento-foco-sobre-preto[^"]*"/);
  });
});

describe('LayoutAcesso (carregamento visível sobre a foto)', () => {
  it('enquanto a tela filha carrega (lazy que não resolve), o texto de carregamento aparece e não é sr-only', () => {
    // Promessa que nunca resolve: a tela fica em carregamento durante o teste inteiro.
    const TelaLenta = lazy(() => new Promise<{ default: ComponentType }>(() => undefined));

    render(
      <AutenticacaoContexto.Provider value={sessaoVisitante}>
        <MemoryRouter initialEntries={['/entrar']}>
          <Routes>
            <Route element={<LayoutAcesso />}>
              <Route path="/entrar" element={<TelaLenta />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AutenticacaoContexto.Provider>,
    );

    const texto = screen.getByText(MENSAGEM_CARREGANDO);
    const indicador = texto.closest('output');
    expect(indicador).not.toBeNull();
    expect(indicador?.className).not.toContain('sr-only');
    expect(indicador?.className).toContain('text-sobre-preto-secundario');
    expect(texto.className).not.toContain('sr-only');
  });
});
