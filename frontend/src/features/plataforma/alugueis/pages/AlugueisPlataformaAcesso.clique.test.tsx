// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactElement } from 'react';
import type { RouteObject } from 'react-router-dom';
import { LayoutBackOffice } from '@/layouts/LayoutBackOffice';
import { rotas } from '@/routes/rotas';
import { RotaPlataforma } from '@/routes/RotaPlataforma';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import { MENSAGEM_PLATAFORMA_USUARIOS } from '@/lib/mensagensPlataformaUsuarios';
import LayoutAlugueisPlataforma from './LayoutAlugueisPlataforma';

afterEach(() => cleanup());

const ITEM_ALUGUEIS = `href="${CAMINHOS.plataformaAlugueis}"`;
const ITEM_USUARIOS = `href="${CAMINHOS.plataformaUsuarios}"`;
const CONTEUDO_PROTEGIDO = 'conteudo protegido de aluguéis';

function usuarioCom(cargo: CargoFuncionario, operadora: boolean): UsuarioSessao {
  return { nome: 'Teste', perfil: 'funcionario', cargo, empresaOperadora: operadora, equipeSuporteAutovia: operadora };
}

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

function menuDe(usuario: UsuarioSessao): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[CAMINHOS.visaoGeral]}>
        <LayoutBackOffice />
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

/** Tela protegida pela guarda real (RotaPlataforma), com um conteúdo de teste dentro. */
function protegidoPara(usuario: UsuarioSessao): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[CAMINHOS.plataformaAlugueisReservas]}>
        <Routes>
          <Route element={<RotaPlataforma />}>
            <Route path={CAMINHOS.plataformaAlugueisReservas} element={<p>{CONTEUDO_PROTEGIDO}</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

function acharRota(lista: readonly RouteObject[], caminho: string): RouteObject | undefined {
  for (const rota of lista) {
    if (rota.path === caminho) return rota;
    if (rota.children) {
      const achada = acharRota(rota.children, caminho);
      if (achada) return achada;
    }
  }
  return undefined;
}

describe('menu: "Aluguéis das locadoras" no grupo Plataforma', () => {
  it('aparece para o ADMINISTRADOR da empresa operadora', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', true))).toContain(ITEM_ALUGUEIS);
  });

  it('não aparece para o ADMINISTRADOR de locadora comum nem para outro cargo da operadora', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', false))).not.toContain(ITEM_ALUGUEIS);
    expect(menuDe(usuarioCom('GESTOR_FROTA', true))).not.toContain(ITEM_ALUGUEIS);
  });

  it('fica DEPOIS de "Usuários" no menu (mesmo grupo)', () => {
    const marcado = menuDe(usuarioCom('ADMINISTRADOR', true));
    const posicaoUsuarios = marcado.indexOf(ITEM_USUARIOS);
    const posicaoAlugueis = marcado.indexOf(ITEM_ALUGUEIS);
    expect(posicaoUsuarios).toBeGreaterThan(-1);
    expect(posicaoAlugueis).toBeGreaterThan(posicaoUsuarios);
    expect(marcado).toContain(MENSAGEM_PLATAFORMA_USUARIOS);
    expect(marcado).toContain(MENSAGEM_COMPRAS_MENU_ALUGUEIS);
  });
});

describe('acesso: só o administrador da empresa operadora', () => {
  it('o administrador da operadora vê o conteúdo protegido', () => {
    expect(protegidoPara(usuarioCom('ADMINISTRADOR', true))).toContain(CONTEUDO_PROTEGIDO);
  });

  it('o administrador de locadora comum não vê o conteúdo', () => {
    expect(protegidoPara(usuarioCom('ADMINISTRADOR', false))).not.toContain(CONTEUDO_PROTEGIDO);
  });

  it('outros cargos da operadora não veem o conteúdo', () => {
    expect(protegidoPara(usuarioCom('GESTOR_FROTA', true))).not.toContain(CONTEUDO_PROTEGIDO);
  });
});

describe('rotas de aluguéis (roteador real)', () => {
  it('/alugueis redireciona para /alugueis/reservas (sem histórico)', () => {
    const elemento = acharRota(rotas, CAMINHOS.plataformaAlugueis)?.element as ReactElement | undefined;
    expect(elemento?.props).toMatchObject({ to: CAMINHOS.plataformaAlugueisReservas, replace: true });
  });

  it('reservas e locações estão dentro da guarda RotaPlataforma', () => {
    const guarda = (function achar(lista: readonly RouteObject[]): RouteObject | undefined {
      for (const rota of lista) {
        if (rota.element && (rota.element as ReactElement).type === RotaPlataforma) return rota;
        if (rota.children) {
          const achada = achar(rota.children);
          if (achada) return achada;
        }
      }
      return undefined;
    })(rotas);
    const caminhosDe = (lista: readonly RouteObject[] | undefined): string[] =>
      (lista ?? []).flatMap((filha) => [...(filha.path ? [filha.path] : []), ...caminhosDe(filha.children)]);
    const caminhos = caminhosDe(guarda?.children);
    expect(caminhos).toContain(CAMINHOS.plataformaAlugueisReservas);
    expect(caminhos).toContain(CAMINHOS.plataformaAlugueisLocacoes);
  });
});

describe('abas de aluguéis', () => {
  it('em /reservas, a aba Reservas tem aria-current e a de Locações não', () => {
    renderizarComoFuncionario(
      <Routes>
        <Route element={<LayoutAlugueisPlataforma />}>
          <Route path={CAMINHOS.plataformaAlugueisReservas} element={<p>reservas</p>} />
          <Route path={CAMINHOS.plataformaAlugueisLocacoes} element={<p>locacoes</p>} />
        </Route>
      </Routes>,
      { rota: CAMINHOS.plataformaAlugueisReservas },
    );

    expect(screen.getByRole('link', { name: 'Reservas' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Locações' }).getAttribute('aria-current')).toBeNull();
  });

  it('em /locacoes, a aba Locações é a atual', () => {
    renderizarComoFuncionario(
      <Routes>
        <Route element={<LayoutAlugueisPlataforma />}>
          <Route path={CAMINHOS.plataformaAlugueisReservas} element={<p>reservas</p>} />
          <Route path={CAMINHOS.plataformaAlugueisLocacoes} element={<p>locacoes</p>} />
        </Route>
      </Routes>,
      { rota: CAMINHOS.plataformaAlugueisLocacoes },
    );

    expect(screen.getByRole('link', { name: 'Locações' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Reservas' }).getAttribute('aria-current')).toBeNull();
  });
});
