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

/** Lista de classes do primeiro elemento com a abertura dada (ex.: `<aside`). Sem elemento, lista vazia. */
function classesDe(html: string, abertura: RegExp): string[] {
  const trecho = abertura.exec(html)?.[0] ?? '';
  return (trecho.match(/class="([^"]*)"/)?.[1] ?? '').split(' ').filter(Boolean);
}

describe('LayoutBackOffice: a partir de lg a lateral fica, abaixo de lg ela some', () => {
  it('o aside é escondido (hidden) e volta em lg (lg:flex), com a mesma largura e a mesma cor', () => {
    const classes = classesDe(renderizarLayout(), /<aside[^>]*>/);

    expect(classes).toContain('hidden');
    expect(classes).toContain('lg:flex');
    expect(classes).toContain('w-64');
    expect(classes).toContain('bg-navy');
    expect(classes).not.toContain('flex');
  });

  it('o conteúdo recua 256 px só em lg (lg:pl-64) e não tem pl-64 solto', () => {
    const classes = classesDe(renderizarLayout(), /<div class="flex min-h-screen flex-col[^"]*"/);

    expect(classes).toContain('lg:pl-64');
    expect(classes).not.toContain('pl-64');
  });
});

describe('LayoutBackOffice: margens do cabeçalho e do main (16, 24 e 32 px)', () => {
  it('o header tem px-4 md:px-6 lg:px-8', () => {
    const classes = classesDe(renderizarLayout(), /<header[^>]*>/);

    expect(classes).toContain('px-4');
    expect(classes).toContain('md:px-6');
    expect(classes).toContain('lg:px-8');
    expect(classes).not.toContain('px-8');
  });

  it('o main tem px-4 md:px-6 lg:px-8', () => {
    const classes = classesDe(renderizarLayout(), /<main[^>]*>/);

    expect(classes).toContain('px-4');
    expect(classes).toContain('md:px-6');
    expect(classes).toContain('lg:px-8');
    expect(classes).not.toContain('px-8');
  });
});

describe('LayoutBackOffice: botão Abrir menu no cabeçalho', () => {
  function botaoAbrir(html: string): string {
    return html.match(/<button[^>]*aria-label="Abrir menu"[^>]*>/)?.[0] ?? '';
  }

  it('é type="button", tem 40 x 40 px, some em lg (lg:hidden) e abre a gaveta fechada (aria-expanded=false, sem aria-controls)', () => {
    const botao = botaoAbrir(renderizarLayout());
    const classes = (botao.match(/class="([^"]*)"/)?.[1] ?? '').split(' ');

    expect(botao).toContain('type="button"');
    expect(botao).toContain('aria-expanded="false"');
    expect(botao).not.toContain('aria-controls');
    expect(classes).toContain('h-10');
    expect(classes).toContain('w-10');
    expect(classes).toContain('lg:hidden');
  });

  it('fica antes do texto "Locadora / Back office"', () => {
    const html = renderizarLayout();
    const textoCabecalho = html.indexOf('Back office</p>');

    expect(html.indexOf('aria-label="Abrir menu"')).toBeLessThan(textoCabecalho);
  });

  it('o envoltório do botão e do texto só encolhe abaixo de lg (max-lg:min-w-0 e max-lg:flex-1), sem min-w-0 nem flex-1 soltos', () => {
    const html = renderizarLayout();
    const classes = classesDe(html.slice(html.indexOf('<header')), /<div[^>]*>/);

    expect(classes).toEqual(expect.arrayContaining(['max-lg:min-w-0', 'max-lg:flex-1']));
    expect(classes).not.toContain('min-w-0');
    expect(classes).not.toContain('flex-1');
  });

  it('o texto "Locadora / Back office" corta com reticências só abaixo de lg (max-lg:min-w-0 e max-lg:truncate), sem min-w-0 nem truncate soltos', () => {
    const html = renderizarLayout();
    const classesTexto = classesDe(html.slice(html.indexOf('<header')), /<p[^>]*>/);

    expect(classesTexto).toEqual(expect.arrayContaining(['max-lg:min-w-0', 'max-lg:truncate']));
    expect(classesTexto).not.toContain('min-w-0');
    expect(classesTexto).not.toContain('truncate');
  });

  it('"Ver site" fica inteiro só abaixo de lg (max-lg:shrink-0), sem shrink-0 solto', () => {
    const html = renderizarLayout();
    const fim = html.indexOf('Ver site');
    const inicio = html.lastIndexOf('<a', fim);
    const abertura = html.slice(inicio, html.indexOf('>', inicio) + 1);
    const classes = classesDe(abertura, /<a[^>]*>/);

    expect(fim).toBeGreaterThan(-1);
    expect(classes).toContain('max-lg:shrink-0');
    expect(classes).not.toContain('shrink-0');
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

describe('barras presas no pé da tela acompanham a margem (R3)', () => {
  it('BarraAcoesVeiculo (edição) tem -mx-4 md:-mx-6 lg:-mx-8 e px-4 md:px-6 lg:px-8', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesVeiculo modo="edicao" formId="formulario" enviando={false} aoCancelar={() => undefined} />,
    );
    const classes = classesDe(html, /<aside[^>]*>/);

    expect(classes).toEqual(expect.arrayContaining(['-mx-4', 'md:-mx-6', 'lg:-mx-8', 'px-4', 'md:px-6', 'lg:px-8']));
    expect(classes).not.toContain('-mx-8');
    expect(classes).not.toContain('px-8');
  });

  it('BarraAcoesVeiculo (leitura) tem as mesmas classes de margem', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesVeiculo modo="edicao" formId="formulario" enviando={false} aoCancelar={() => undefined} somenteLeitura />,
    );
    const classes = classesDe(html, /<aside[^>]*>/);

    expect(classes).toEqual(expect.arrayContaining(['-mx-4', 'md:-mx-6', 'lg:-mx-8', 'px-4', 'md:px-6', 'lg:px-8']));
    expect(classes).not.toContain('-mx-8');
    expect(classes).not.toContain('px-8');
  });

  it('BarraAcaoRetirada tem as mesmas classes de margem, sem -mx-8 nem px-8 soltos', () => {
    const html = renderToStaticMarkup(<BarraAcaoRetirada pronto={false} ligado carregando={false} />);
    const classes = classesDe(html, /<div class="sticky[^"]*"/);

    expect(classes).toEqual(expect.arrayContaining(['-mx-4', 'md:-mx-6', 'lg:-mx-8', 'px-4', 'md:px-6', 'lg:px-8']));
    expect(classes).not.toContain('-mx-8');
    expect(classes).not.toContain('px-8');
  });

  it('BarraAcaoRetirada guarda só a ordem de classes que o teste antigo da retirada exige (sticky bottom-0, -mx-8 e px-8 ao fim)', () => {
    const html = renderToStaticMarkup(<BarraAcaoRetirada pronto={false} ligado carregando={false} />);

    expect(html).toMatch(/class="sticky bottom-0 [^"]*-mx-8 [^"]*px-8 /);
  });
});
