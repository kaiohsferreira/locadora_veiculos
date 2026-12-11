// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server.js';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import { LayoutPublico } from './LayoutPublico';

afterEach(cleanup);

const sessaoVisitante: AutenticacaoContextoValor = {
  usuario: null,
  autenticado: false,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: () => false,
};

function renderizar(rota: string) {
  return renderToStaticMarkup(
    <StaticRouter location={rota}>
      <AutenticacaoContexto.Provider value={sessaoVisitante}>
        <LayoutPublico />
      </AutenticacaoContexto.Provider>
    </StaticRouter>,
  );
}

function sessaoCom(usuario: UsuarioSessao, sair = vi.fn()): AutenticacaoContextoValor {
  return {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
}

function montarNoNavegador(sessao: AutenticacaoContextoValor, rota = '/seminovos') {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <AutenticacaoContexto.Provider value={sessao}>
        <LayoutPublico />
      </AutenticacaoContexto.Provider>
    </MemoryRouter>,
  );
}

describe('cabeçalho com sessão (navegador simulado)', () => {
  it('cliente: mostra o nome (cortado, com o nome inteiro em title) e Sair, sem Entrar nem Back office', () => {
    const nome = 'Maria Aparecida dos Santos Oliveira Sobrenome Muito Longo';
    montarNoNavegador(sessaoCom({ nome, perfil: 'cliente' }));
    const nomeNaTela = screen.getAllByText(nome)[0];
    expect(nomeNaTela.className).toContain('truncate');
    expect(nomeNaTela.parentElement?.getAttribute('title')).toBe(nome);
    expect(screen.getAllByRole('button', { name: 'Sair' }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Entrar')).toBeNull();
    expect(screen.queryByText('Back office')).toBeNull();
  });

  it('clicar em Sair encerra a sessão', () => {
    const sair = vi.fn();
    montarNoNavegador(sessaoCom({ nome: 'Ana', perfil: 'cliente' }, sair));
    fireEvent.click(screen.getAllByRole('button', { name: 'Sair' })[0]);
    expect(sair).toHaveBeenCalledTimes(1);
  });

  it('funcionário: mostra o link Back office', () => {
    montarNoNavegador(sessaoCom({ nome: 'Teste', perfil: 'funcionario', cargo: 'ADMINISTRADOR' }));
    expect(screen.getAllByRole('link', { name: 'Back office' }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Entrar')).toBeNull();
  });

  it('funcionário: o link Back office e o Sair do desktop têm o mesmo tamanho (mesma altura mínima)', () => {
    montarNoNavegador(sessaoCom({ nome: 'Teste', perfil: 'funcionario', cargo: 'ADMINISTRADOR' }));
    // Primeiro na ordem do DOM: o do cabeçalho desktop (o do menu do celular vem depois).
    const [linkBackOffice] = screen.getAllByRole('link', { name: 'Back office' });
    const [botaoSair] = screen.getAllByRole('button', { name: 'Sair' });
    const alturaDe = (elemento: HTMLElement) => elemento.className.split(' ').filter((classe) => classe.startsWith('min-h-'));
    expect(alturaDe(linkBackOffice)).not.toEqual([]);
    expect(alturaDe(linkBackOffice)).toEqual(alturaDe(botaoSair));
  });

  it('abre e fecha o menu de celular pelo botão Abrir menu, e um item do menu o fecha', () => {
    montarNoNavegador(sessaoCom({ nome: 'Ana', perfil: 'cliente' }));
    const botao = screen.getByRole('button', { name: 'Abrir menu' });
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    const menu = document.getElementById(botao.getAttribute('aria-controls') ?? '') as HTMLElement;
    expect(menu.className).toContain('hidden');

    fireEvent.click(botao);
    const fechar = screen.getByRole('button', { name: 'Fechar menu' });
    expect(fechar.getAttribute('aria-expanded')).toBe('true');
    expect(menu.className).toContain('block');
    expect(within(menu).getByRole('link', { name: 'Minhas reservas' })).toBeTruthy();

    fireEvent.click(fechar);
    expect(screen.getByRole('button', { name: 'Abrir menu' }).getAttribute('aria-expanded')).toBe('false');
    expect(menu.className).toContain('hidden');

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }));
    fireEvent.click(within(menu).getByRole('link', { name: 'Seminovos' }));
    expect(screen.getByRole('button', { name: 'Abrir menu' }).getAttribute('aria-expanded')).toBe('false');
  });
});

describe('navegação móvel da busca pública', () => {
  it.each(['/', '/veiculos?dataRetirada=2099-06-10'])('liga atalhos reais ao carregar %s', (rota) => {
    const html = renderizar(rota);
    const atalhos = html.match(/<nav aria-label="Navegação rápida de aluguel"[\s\S]*?<\/nav>/)?.[0];

    // Os atalhos ficam fixos no rodapé abaixo de lg (1024 px), inclusive no tablet (768 px).
    expect(atalhos).toContain('lg:hidden');
    expect(atalhos).toContain('href="/"');
    expect(atalhos).toContain('href="/seminovos"');
    expect(atalhos).toContain('href="/minhas-reservas"');
    const idMenu = atalhos?.match(/aria-controls="([^"]+)"/)?.[1];
    expect(idMenu).toBeTruthy();
    expect(html).toContain(`id="${idMenu}" aria-label="Navegação principal (celular)"`);
    expect(atalhos).toContain(rota === '/' ? 'aria-current="page"' : 'aria-current="true"');
  });

  it.each(['/seminovos', '/veiculos/7', '/reservas/checkout/7', '/minhas-reservas'])(
    'mantém a navegação pública normal em %s',
    (rota) => expect(renderizar(rota)).not.toContain('Navegação rápida de aluguel'),
  );
});

describe('cabeçalho do portal do cliente (barra preta de uma linha)', () => {
  it('mostra os cinco itens no menu de tela larga e o botão Abrir menu abaixo de lg', () => {
    const html = renderizar('/seminovos');
    expect(html).toMatch(/<nav aria-label="Navegação principal" class="hidden min-w-0 flex-1 lg:block">/);
    for (const rotulo of ['Início', 'Seminovos', 'Minhas reservas', 'Minhas locações', 'Pagamentos']) {
      expect(html).toContain(`>${rotulo}</a>`);
    }
    const classeBotao = html.match(/<button[^>]*class="([^"]*)"[^>]*aria-label="Abrir menu"/)?.[1] ?? '';
    expect(classeBotao).toContain('lg:hidden');
  });

  it('marca o item ativo com aria-current e o sublinhado de acento', () => {
    const html = renderizar('/minhas-reservas');
    const ativo = html.match(/<a[^>]*aria-current="page"[^>]*>Minhas reservas<\/a>/)?.[0] ?? '';
    expect(ativo).toContain('after:bg-acento');
    expect(ativo).toContain('text-sobre-preto');
  });

  it('oferece Entrar ao visitante, sem o link Back office', () => {
    const html = renderizar('/seminovos');
    expect(html).toMatch(/<a[^>]*href="\/entrar"[^>]*>Entrar<\/a>/);
    expect(html).not.toContain('Back office');
  });

  it('o rodapé traz a frase do protótipo com o ano atual', () => {
    const html = renderizar('/seminovos');
    expect(html).toContain(`© ${new Date().getFullYear()} AutoVia. Aluguel e venda de veículos de locadoras parceiras.`);
  });
});
