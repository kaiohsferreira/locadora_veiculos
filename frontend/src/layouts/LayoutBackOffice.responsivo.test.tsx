import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BarraAcoesVeiculo } from '@/features/frota/componentes/BarraAcoesVeiculo';
import { BarraAcaoRetirada } from '@/features/locacoes/retirada/componentes/BarraAcaoRetirada';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import type { UsuarioSessao } from '@/types/autenticacao';
import { LayoutBackOffice } from './LayoutBackOffice';

const ADMINISTRADOR: UsuarioSessao = { nome: 'Marina Costa', perfil: 'funcionario', cargo: 'ADMINISTRADOR' };

function contextoCom(usuario: UsuarioSessao | null): AutenticacaoContextoValor {
  return {
    usuario,
    autenticado: usuario !== null,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => usuario !== null && perfis.includes(usuario.perfil),
  };
}

function renderizarLayout(usuario: UsuarioSessao | null = ADMINISTRADOR): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[CAMINHOS.visaoGeral]}>
        <Routes>
          <Route element={<LayoutBackOffice />}>
            <Route path={CAMINHOS.visaoGeral} element={<p>Conteúdo da página</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

/** Lista de classes do primeiro elemento com a abertura dada (ex.: `<header`). Sem elemento, lista vazia. */
function classesDe(html: string, abertura: RegExp): string[] {
  const trecho = abertura.exec(html)?.[0] ?? '';
  return (trecho.match(/class="([^"]*)"/)?.[1] ?? '').split(' ').filter(Boolean);
}

/** Abertura do botão "Abrir menu". */
function botaoAbrir(html: string): string {
  return html.match(/<button[^>]*aria-label="Abrir menu"[^>]*>/)?.[0] ?? '';
}

describe('LayoutBackOffice: sem menu lateral (cabeçalho de duas linhas)', () => {
  it('não há aside nem recuo de lateral no conteúdo', () => {
    const html = renderizarLayout();

    expect(html).not.toContain('<aside');
    expect(html).not.toContain('pl-64');
    expect(html).not.toContain('lg:pl-64');
  });

  it('a linha de módulos fica escondida abaixo de lg e aparece a partir dela (hidden lg:flex)', () => {
    const html = renderizarLayout();
    const classes = classesDe(html.slice(html.indexOf('<header')), /<div class="hidden[^"]*"/);

    expect(classes).toContain('hidden');
    expect(classes).toContain('lg:flex');
    expect(html).toContain('aria-label="Módulos do sistema"');
  });

  it('o main não tem padding: cada página monta o próprio contêiner', () => {
    const classes = classesDe(renderizarLayout(), /<main[^>]*>/);

    expect(classes.some((classe) => /^p[xytrbl]?-/.test(classe))).toBe(false);
    expect(classes).toContain('flex');
    expect(classes).toContain('flex-1');
  });

  it('o cabeçalho e a linha de módulos usam a margem da página (px-margem-pagina)', () => {
    const html = renderizarLayout();
    const cabecalho = classesDe(html, /<div class="flex min-h-\[60px\][^"]*"/);
    const linhaModulos = classesDe(html, /<div class="hidden flex-wrap[^"]*"/);

    expect(cabecalho).toContain('px-margem-pagina');
    expect(linhaModulos).toContain('px-margem-pagina');
  });

  it('o cabeçalho é preto (bg-preto) e fixo no topo', () => {
    const classes = classesDe(renderizarLayout(), /<header[^>]*>/);

    expect(classes).toContain('bg-preto');
    expect(classes).toContain('sticky');
    expect(classes).toContain('top-0');
  });
});

describe('LayoutBackOffice: botão Abrir menu no cabeçalho', () => {
  it('é type="button", tem 44 x 44 px, some a partir de lg e abre a gaveta fechada (aria-expanded=false, sem aria-controls)', () => {
    const botao = botaoAbrir(renderizarLayout());
    const classes = (botao.match(/class="([^"]*)"/)?.[1] ?? '').split(' ');

    expect(botao).toContain('type="button"');
    expect(botao).toContain('aria-expanded="false"');
    expect(botao).not.toContain('aria-controls');
    expect(classes).toContain('h-11');
    expect(classes).toContain('w-11');
    expect(classes).toContain('lg:hidden');
  });

  it('fica antes do texto "Back office" no cabeçalho', () => {
    const html = renderizarLayout();

    expect(html.indexOf('aria-label="Abrir menu"')).toBeLessThan(html.indexOf('Back office '));
  });

  it('o nome da locadora fica depois do rótulo "Back office", só a partir de md (hidden md:block)', () => {
    const html = renderizarLayout({ ...ADMINISTRADOR, empresaNomeFantasia: 'Rota Sul Locadora' });
    const classes = classesDe(html, /<p class="hidden[^"]*"/);

    expect(classes).toContain('md:block');
    expect(html).toContain('>Rota Sul Locadora</span>');
  });

  it('"Ver site" fica escondido só em telas muito estreitas (max-sm:hidden) e a rota é a do site', () => {
    const html = renderizarLayout();
    const fim = html.indexOf('>Ver site</a>');
    const inicio = html.lastIndexOf('<a', fim);
    const abertura = html.slice(inicio, html.indexOf('>', inicio) + 1);

    expect(fim).toBeGreaterThan(-1);
    expect(classesDe(abertura, /<a[^>]*>/)).toContain('max-sm:hidden');
  });

  it('o botão Sair aparece no cabeçalho com sessão', () => {
    expect(renderizarLayout()).toMatch(/<button[^>]*>Sair<\/button>/);
  });
});

describe('LayoutBackOffice: um menu só no DOM e a ordem do Tab', () => {
  it('a lista "Módulos do sistema" aparece uma vez, com a gaveta fechada', () => {
    const html = renderizarLayout();

    expect(html.match(/<nav aria-label="Módulos do sistema"/g)?.length ?? 0).toBe(1);
    expect(html.match(/<dialog/g)?.length ?? 0).toBe(0);
  });

  it('o link "Pular para o conteúdo" vem antes do botão Abrir menu', () => {
    const html = renderizarLayout();

    expect(html.indexOf('href="#conteudo"')).toBeLessThan(html.indexOf('aria-label="Abrir menu"'));
  });
});

describe('barras presas no pé da tela (BarraAcoesFixa): de ponta a ponta, sem margem negativa', () => {
  /** Classes da barra fixa (a div com `sticky bottom-0`), que é a raiz da barra de cada tela. */
  function classesDaBarra(html: string): string[] {
    // A barra pode ser um div (sem rotulo) ou a própria section com aria-label (BarraAcoesFixa com rotulo).
    return (html.match(/<(?:div|section)[^>]*class="sticky bottom-0[^"]*"/)?.[0] ?? '')
      .replace(/^.*class="|"$/g, '')
      .split(' ')
      .filter(Boolean);
  }

  /** Nenhuma classe de margem negativa nem de largura de viewport (que gera rolagem lateral). */
  function semMargemNegativaNemViewport(html: string): void {
    expect(html).not.toMatch(/-mx-/);
    expect(html).not.toMatch(/w-screen|100vw/);
  }

  it('BarraAcoesVeiculo (edição) usa a margem da página e não tem margem negativa', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesVeiculo modo="edicao" formId="formulario" enviando={false} aoCancelar={() => undefined} />,
    );

    expect(classesDaBarra(html)).toEqual(expect.arrayContaining(['sticky', 'bottom-0', 'px-margem-pagina']));
    semMargemNegativaNemViewport(html);
  });

  it('BarraAcoesVeiculo (leitura) segue de ponta a ponta, sem margem negativa', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesVeiculo modo="edicao" formId="formulario" enviando={false} aoCancelar={() => undefined} somenteLeitura />,
    );

    expect(classesDaBarra(html)).toEqual(expect.arrayContaining(['sticky', 'bottom-0', 'px-margem-pagina']));
    semMargemNegativaNemViewport(html);
  });

  it('BarraAcaoRetirada usa a margem da página e não tem margem negativa', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BarraAcaoRetirada pronto={false} ligado carregando={false} />
      </MemoryRouter>,
    );

    expect(classesDaBarra(html)).toEqual(expect.arrayContaining(['sticky', 'bottom-0', 'px-margem-pagina']));
    semMargemNegativaNemViewport(html);
  });

  it('a barra não usa classe de largura de viewport nem fica fora do main: fica colada nas bordas (border-t, bg-branco)', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BarraAcaoRetirada pronto ligado carregando={false} faltam={0} />
      </MemoryRouter>,
    );

    expect(classesDaBarra(html)).toEqual(expect.arrayContaining(['border-t', 'border-linha', 'bg-branco']));
    expect(html).not.toMatch(/-mx-8|px-8 /);
  });
});
