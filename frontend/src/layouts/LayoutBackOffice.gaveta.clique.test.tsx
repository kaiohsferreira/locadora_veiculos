// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@/test/clique';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import type { UsuarioSessao } from '@/types/autenticacao';
import { LayoutBackOffice } from './LayoutBackOffice';

const ADMINISTRADOR: UsuarioSessao = { nome: 'Marina Costa', perfil: 'funcionario', cargo: 'ADMINISTRADOR' };
const ATENDENTE: UsuarioSessao = { nome: 'Caio Lima', perfil: 'funcionario', cargo: 'ATENDENTE' };

const NOME_ABRIR = 'Abrir menu';
const NOME_FECHAR = 'Fechar menu';
const NOME_GAVETA = 'Menu do back office';
const NOME_MODULOS = 'Módulos do sistema';

const matchMediaOriginal = window.matchMedia;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  instalarMatchMedia(matchMediaOriginal);
  document.body.style.overflow = '';
});

/** Troca o `matchMedia` do jsdom (que não tem). `undefined` simula o ambiente sem a função. */
function instalarMatchMedia(valor: ((query: string) => MediaQueryList) | undefined): void {
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: valor });
}

interface Renderizacao {
  sair: ReturnType<typeof vi.fn>;
}

function renderizarLayout(
  usuario: UsuarioSessao | null,
  opcoes: { autenticacaoIgnorada?: boolean; rota?: string } = {},
): Renderizacao {
  const sair = vi.fn();
  const autenticacao: AutenticacaoContextoValor = {
    usuario,
    autenticado: usuario !== null,
    autenticacaoIgnorada: opcoes.autenticacaoIgnorada ?? false,
    entrar: () => undefined,
    sair,
    possuiPerfil: (perfis) => usuario !== null && perfis.includes(usuario.perfil),
  };
  render(
    <AutenticacaoContexto.Provider value={autenticacao}>
      <MemoryRouter initialEntries={[opcoes.rota ?? CAMINHOS.visaoGeral]}>
        <Routes>
          <Route element={<LayoutBackOffice />}>
            <Route path={CAMINHOS.visaoGeral} element={<p>Página da visão geral</p>} />
            <Route path={CAMINHOS.frota} element={<p>Página da frota</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
  return { sair };
}

function botaoAbrir(): HTMLElement {
  return screen.getByRole('button', { name: NOME_ABRIR });
}

function gavetaAberta(): HTMLDialogElement | null {
  return document.querySelector<HTMLDialogElement>('dialog');
}

async function abrirGaveta(): Promise<HTMLDialogElement> {
  await userEvent.setup().click(botaoAbrir());
  const dialogo = gavetaAberta();
  if (!dialogo) throw new Error('a gaveta deveria estar aberta');
  return dialogo;
}

function quantidadeDeMenus(): number {
  return document.querySelectorAll(`nav[aria-label="${NOME_MODULOS}"]`).length;
}

describe('gaveta fechada no início', () => {
  it('o botão Abrir menu tem aria-expanded=false e não tem aria-controls', () => {
    renderizarLayout(ADMINISTRADOR);

    expect(botaoAbrir().getAttribute('aria-expanded')).toBe('false');
    expect(botaoAbrir().hasAttribute('aria-controls')).toBe(false);
  });

  it('não há dialog no DOM e há exatamente 1 nav "Módulos do sistema"', () => {
    renderizarLayout(ADMINISTRADOR);

    expect(gavetaAberta()).toBeNull();
    expect(quantidadeDeMenus()).toBe(1);
  });
});

describe('o clique abre a gaveta', () => {
  it('abre o dialog com o nome "Menu do back office", com aria-expanded=true e aria-controls igual ao id dele', async () => {
    renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    expect(screen.getByRole('dialog', { name: NOME_GAVETA })).toBe(dialogo);
    expect(botaoAbrir().getAttribute('aria-expanded')).toBe('true');
    expect(botaoAbrir().getAttribute('aria-controls')).toBe(dialogo.id);
    expect(dialogo.id).not.toBe('');
  });

  it('o foco vai para o botão "Fechar menu"', async () => {
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();

    expect(document.activeElement).toBe(screen.getByRole('button', { name: NOME_FECHAR }));
  });

  it('continua com exatamente 1 nav "Módulos do sistema" e trava a rolagem do corpo', async () => {
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();

    expect(quantidadeDeMenus()).toBe(1);
    expect(document.body.style.overflow).toBe('hidden');
  });
});

describe('fechamentos', () => {
  it('o X fecha, restaura a rolagem e devolve o foco ao botão de menu', async () => {
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();

    await userEvent.setup().click(screen.getByRole('button', { name: NOME_FECHAR }));

    expect(gavetaAberta()).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(botaoAbrir());
  });

  it('o Esc (evento cancel) fecha, restaura a rolagem e devolve o foco', async () => {
    renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    act(() => {
      fireEvent(dialogo, new Event('cancel', { cancelable: true }));
    });

    expect(gavetaAberta()).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(botaoAbrir());
  });

  it('o clique no fundo (alvo é o próprio dialog) fecha, restaura a rolagem e devolve o foco', async () => {
    renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    fireEvent.click(dialogo);

    expect(gavetaAberta()).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(botaoAbrir());
  });

  it('um clique dentro do painel não fecha a gaveta', async () => {
    renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    fireEvent.click(within(dialogo).getByRole('navigation', { name: NOME_MODULOS }));

    expect(gavetaAberta()).not.toBeNull();
  });

  it('um link de outra página fecha, leva à página e devolve o foco ao botão de menu', async () => {
    renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    await userEvent.setup().click(within(dialogo).getByRole('link', { name: 'Frota' }));

    expect(gavetaAberta()).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(screen.getByText('Página da frota')).toBeTruthy();
    expect(document.activeElement).toBe(botaoAbrir());
  });

  it('o link da página atual também fecha a gaveta e devolve o foco', async () => {
    renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    await userEvent.setup().click(within(dialogo).getByRole('link', { name: 'Visão geral' }));

    expect(gavetaAberta()).toBeNull();
    expect(document.activeElement).toBe(botaoAbrir());
  });

  it('o logotipo também fecha a gaveta', async () => {
    renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    await userEvent
      .setup()
      .click(within(dialogo).getByRole('link', { name: 'AutoVia back office, ir para a visão geral' }));

    expect(gavetaAberta()).toBeNull();
    expect(document.activeElement).toBe(botaoAbrir());
  });

  it('o Sair fecha a gaveta, restaura a rolagem e chama sair', async () => {
    const { sair } = renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    await userEvent.setup().click(within(dialogo).getByRole('button', { name: 'Sair' }));

    expect(sair).toHaveBeenCalledTimes(1);
    expect(gavetaAberta()).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('um close nativo (que não veio do React) atualiza o estado e restaura a rolagem', async () => {
    renderizarLayout(ADMINISTRADOR);
    const dialogo = await abrirGaveta();

    act(() => {
      dialogo.close();
    });

    expect(gavetaAberta()).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(botaoAbrir().getAttribute('aria-expanded')).toBe('false');
  });
});

describe('mesmos links da barra e da gaveta, por perfil', () => {
  const perfis: readonly { nome: string; usuario: UsuarioSessao | null; ignorada?: boolean }[] = [
    { nome: 'administrador de locadora', usuario: ADMINISTRADOR },
    { nome: 'atendente', usuario: ATENDENTE },
    { nome: 'gestor de frota', usuario: { nome: 'Lia Rocha', perfil: 'funcionario', cargo: 'GESTOR_FROTA' } },
    { nome: 'financeiro', usuario: { nome: 'Bia Lima', perfil: 'funcionario', cargo: 'FINANCEIRO' } },
    { nome: 'vendedor', usuario: { nome: 'Roberto Dias', perfil: 'funcionario', cargo: 'VENDEDOR' } },
    { nome: 'administrativo', usuario: { nome: 'Caio Souza', perfil: 'funcionario', cargo: 'ADMINISTRATIVO' } },
    {
      nome: 'administrador da operadora com a equipe AUTOVIA',
      usuario: { nome: 'Dono', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: true, equipeSuporteAutovia: true },
    },
    {
      nome: 'administrador da operadora de tipo LOCADORA',
      usuario: { nome: 'Dono', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: true, equipeSuporteAutovia: false },
    },
    { nome: 'autenticação ignorada (desenvolvimento)', usuario: null, ignorada: true },
  ];

  /** Só os links dentro das navs de módulos, na ordem. */
  function linksDe(raiz: ParentNode): string[] {
    return Array.from(raiz.querySelectorAll('nav a')).map((link) => `${link.textContent}|${link.getAttribute('href')}`);
  }

  /** Controles fora das navs que a barra e a gaveta têm em comum: Ver site, o link do outro mundo e Sair. */
  const TEXTOS_CONTROLES = ['Ver site', 'Back office da locadora', 'Administração da plataforma', 'Sair'];
  function controlesDe(raiz: ParentNode): string[] {
    return Array.from(raiz.querySelectorAll('a, button'))
      .filter((elemento) => TEXTOS_CONTROLES.includes(elemento.textContent?.trim() ?? ''))
      .map((elemento) => `${elemento.textContent?.trim()}|${elemento.getAttribute('href') ?? ''}`);
  }

  for (const perfil of perfis) {
    it(`para ${perfil.nome}, a gaveta aberta tem os mesmos links de módulo, Ver site, link do outro mundo e Sair da barra`, async () => {
      renderizarLayout(perfil.usuario, { autenticacaoIgnorada: perfil.ignorada ?? false });
      const cabecalho = document.querySelector('header') ?? document.body;
      const daBarra = linksDe(cabecalho);
      const controlesDaBarra = controlesDe(cabecalho);

      const dialogo = await abrirGaveta();

      expect(daBarra.length).toBeGreaterThan(1);
      expect(linksDe(dialogo)).toEqual(daBarra);
      expect(controlesDe(dialogo)).toEqual(controlesDaBarra);
      expect(controlesDaBarra).toContain(`Ver site|${CAMINHOS.inicio}`);
      if (perfil.usuario !== null) expect(controlesDaBarra).toContain('Sair|');
    });
  }

  it('o administrador da operadora com a equipe AUTOVIA vê o link para a plataforma na barra e na gaveta', async () => {
    renderizarLayout({
      nome: 'Dono',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaOperadora: true,
      equipeSuporteAutovia: true,
    });
    const link = `Administração da plataforma|${CAMINHOS.plataformaVisaoGeral}`;

    expect(controlesDe(document.querySelector('header') ?? document.body)).toContain(link);
    expect(controlesDe(await abrirGaveta())).toContain(link);
  });
});

describe('matchMedia (fecha a gaveta ao chegar a 1024 px)', () => {
  /** Instala um matchMedia que guarda os ouvintes de `change` num conjunto (o do teste lê o conjunto). */
  function instalarOuvintesMatchMedia(): Set<(evento: MediaQueryListEvent) => void> {
    const ouvintes = new Set<(evento: MediaQueryListEvent) => void>();
    instalarMatchMedia(
      (query: string) =>
        ({
          matches: false,
          media: query,
          addEventListener: (_tipo: string, ouvinte: (evento: MediaQueryListEvent) => void) => ouvintes.add(ouvinte),
          removeEventListener: (_tipo: string, ouvinte: (evento: MediaQueryListEvent) => void) => ouvintes.delete(ouvinte),
        }) as unknown as MediaQueryList,
    );
    return ouvintes;
  }

  function dispararChange(ouvintes: Set<(evento: MediaQueryListEvent) => void>, matches: boolean): void {
    act(() => {
      for (const ouvinte of ouvintes) ouvinte({ matches } as MediaQueryListEvent);
    });
  }

  it('ao cruzar 1024 px com a gaveta aberta e o botão de menu sem poder receber foco, o foco vai para o main', async () => {
    const ouvintes = instalarOuvintesMatchMedia();
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();
    // A partir de lg o botão está em display:none; no jsdom simulamos isso com focus() sem efeito.
    vi.spyOn(botaoAbrir(), 'focus').mockImplementation(() => undefined);

    dispararChange(ouvintes, true);

    expect(gavetaAberta()).toBeNull();
    expect(document.activeElement).toBe(document.getElementById('conteudo'));
  });

  it('ao cruzar 1024 px, o foco vai para o main sem rolar a página (preventScroll)', async () => {
    const ouvintes = instalarOuvintesMatchMedia();
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();
    // Sem preventScroll, o foco rola a página; o espião só observa, a implementação real continua.
    vi.spyOn(botaoAbrir(), 'focus').mockImplementation(() => undefined);
    const conteudo = document.getElementById('conteudo') as HTMLElement;
    const espiaFocoConteudo = vi.spyOn(conteudo, 'focus');

    dispararChange(ouvintes, true);

    expect(espiaFocoConteudo).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(conteudo);
  });

  it('com o botão de menu podendo receber foco, o foco volta ao botão (e não ao main)', async () => {
    const ouvintes = instalarOuvintesMatchMedia();
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();

    dispararChange(ouvintes, true);

    expect(gavetaAberta()).toBeNull();
    expect(document.activeElement).toBe(botaoAbrir());
  });

  it('um change com matches=false NÃO fecha a gaveta: o dialog continua e a rolagem continua travada', async () => {
    const ouvintes = instalarOuvintesMatchMedia();
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();

    dispararChange(ouvintes, false);

    expect(gavetaAberta()).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('com a gaveta aberta há exatamente 1 ouvinte de change; depois de fechar, nenhum', async () => {
    const ouvintes = instalarOuvintesMatchMedia();
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();

    expect(ouvintes.size).toBe(1);

    await userEvent.setup().click(screen.getByRole('button', { name: NOME_FECHAR }));

    expect(ouvintes.size).toBe(0);
  });

  it('com overflow prévio "scroll", durante a gaveta fica "hidden" e depois de fechar volta a "scroll"', async () => {
    document.body.style.overflow = 'scroll';
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();

    expect(document.body.style.overflow).toBe('hidden');

    await userEvent.setup().click(screen.getByRole('button', { name: NOME_FECHAR }));

    expect(document.body.style.overflow).toBe('scroll');
  });

  it('um change com matches=true fecha a gaveta, restaura a rolagem e não quebra', async () => {
    const ouvintes = new Set<(evento: MediaQueryListEvent) => void>();
    instalarMatchMedia(
      (query: string) =>
        ({
          matches: false,
          media: query,
          addEventListener: (_tipo: string, ouvinte: (evento: MediaQueryListEvent) => void) => ouvintes.add(ouvinte),
          removeEventListener: (_tipo: string, ouvinte: (evento: MediaQueryListEvent) => void) => ouvintes.delete(ouvinte),
        }) as unknown as MediaQueryList,
    );
    renderizarLayout(ADMINISTRADOR);
    await abrirGaveta();

    act(() => {
      for (const ouvinte of ouvintes) ouvinte({ matches: true } as MediaQueryListEvent);
    });

    expect(gavetaAberta()).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('sem matchMedia definido, abrir e fechar funciona sem erro', async () => {
    instalarMatchMedia(undefined);
    renderizarLayout(ADMINISTRADOR);

    const dialogo = await abrirGaveta();
    fireEvent.click(dialogo);

    expect(gavetaAberta()).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });
});
