// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import type { RouteObject } from 'react-router-dom';
import { LayoutBackOffice } from '@/layouts/LayoutBackOffice';
import { rotas } from '@/routes/rotas';
import { RotaPlataforma } from '@/routes/RotaPlataforma';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import { AbasUsuarios } from '../componentes/AbasUsuarios';

afterEach(() => cleanup());

const ITEM_USUARIOS = `href="${CAMINHOS.plataformaUsuarios}"`;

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

/** Procura a rota de um caminho na árvore do roteador real (rotas.tsx). */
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

describe('menu: item Usuários no grupo Plataforma', () => {
  it('aparece para o ADMINISTRADOR da empresa operadora', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', true))).toContain(ITEM_USUARIOS);
  });

  it('não aparece para o ADMINISTRADOR de locadora comum nem para outro cargo da operadora', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', false))).not.toContain(ITEM_USUARIOS);
    expect(menuDe(usuarioCom('GESTOR_FROTA', true))).not.toContain(ITEM_USUARIOS);
  });
});

describe('rotas de usuários (roteador real)', () => {
  it('/usuarios redireciona para /usuarios/funcionarios (sem histórico)', () => {
    const elemento = acharRota(rotas, CAMINHOS.plataformaUsuarios)?.element as ReactElement | undefined;
    expect(elemento?.props).toMatchObject({ to: CAMINHOS.plataformaUsuariosFuncionarios, replace: true });
  });

  it('funcionários e clientes estão dentro da guarda RotaPlataforma', () => {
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
    /** Todos os caminhos abaixo da guarda, inclusive os de dentro do layout (rota pai sem caminho). */
    const caminhosDe = (lista: readonly RouteObject[] | undefined): string[] =>
      (lista ?? []).flatMap((filha) => [...(filha.path ? [filha.path] : []), ...caminhosDe(filha.children)]);
    const caminhos = caminhosDe(guarda?.children);
    expect(caminhos).toContain(CAMINHOS.plataformaUsuariosFuncionarios);
    expect(caminhos).toContain(CAMINHOS.plataformaUsuariosClientes);
  });
});

describe('abas Funcionários e Clientes', () => {
  it('a aba da página atual tem aria-current; a outra não', () => {
    render(
      <MemoryRouter initialEntries={[CAMINHOS.plataformaUsuariosFuncionarios]}>
        <AbasUsuarios />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Funcionários' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Clientes' }).getAttribute('aria-current')).toBeNull();
  });

  it('em /clientes, a aba de clientes é a atual', () => {
    render(
      <MemoryRouter initialEntries={[CAMINHOS.plataformaUsuariosClientes]}>
        <AbasUsuarios />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Clientes' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Funcionários' }).getAttribute('aria-current')).toBeNull();
  });
});
