// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes, type RouteObject } from 'react-router-dom';
import { LayoutBackOffice } from '@/layouts/LayoutBackOffice';
import { rotas } from '@/routes/rotas';
import { RotaPlataforma } from '@/routes/RotaPlataforma';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';

afterEach(() => cleanup());

const ITEM_LOCADORAS = `href="${CAMINHOS.plataformaLocadoras}"`;
const CONTEUDO_PROTEGIDO = 'Conteúdo protegido';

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
        <Routes>
          <Route element={<LayoutBackOffice />}>
            <Route path={CAMINHOS.visaoGeral} element={<p>Visão geral</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

function renderizarRotaProtegida(usuario: UsuarioSessao) {
  return render(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[CAMINHOS.plataformaLocadoras]}>
        <Routes>
          <Route element={<RotaPlataforma />}>
            <Route path={CAMINHOS.plataformaLocadoras} element={<p>{CONTEUDO_PROTEGIDO}</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

describe('menu: item Locadoras no grupo Plataforma', () => {
  it('aparece para o ADMINISTRADOR da empresa operadora', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', true))).toContain(ITEM_LOCADORAS);
  });

  it('não aparece para o ADMINISTRADOR de locadora comum', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', false))).not.toContain(ITEM_LOCADORAS);
  });

  it('não aparece para funcionário da operadora que não é ADMINISTRADOR', () => {
    expect(menuDe(usuarioCom('GESTOR_FROTA', true))).not.toContain(ITEM_LOCADORAS);
  });
});

/** A rota da guarda RotaPlataforma na árvore real (rotas.tsx). */
function acharGuarda(lista: readonly RouteObject[]): RouteObject | undefined {
  for (const rota of lista) {
    if (rota.element && (rota.element as ReactElement).type === RotaPlataforma) return rota;
    if (rota.children) {
      const achada = acharGuarda(rota.children);
      if (achada) return achada;
    }
  }
  return undefined;
}

/** Todos os caminhos abaixo de uma rota, inclusive os de dentro das rotas pai sem caminho. */
function caminhosDe(lista: readonly RouteObject[] | undefined): string[] {
  return (lista ?? []).flatMap((filha) => [...(filha.path ? [filha.path] : []), ...caminhosDe(filha.children)]);
}

describe('guarda na árvore real de rotas (rotas.tsx)', () => {
  it('a rota das locadoras está dentro da guarda RotaPlataforma (tirar de lá quebra este teste)', () => {
    const guarda = acharGuarda(rotas);

    expect(guarda).toBeDefined();
    expect(caminhosDe(guarda?.children)).toContain(CAMINHOS.plataformaLocadoras);
  });
});

describe('guarda RotaPlataforma: rota das locadoras', () => {
  it('o ADMINISTRADOR da operadora abre a rota', () => {
    renderizarRotaProtegida(usuarioCom('ADMINISTRADOR', true));

    expect(screen.getByText(CONTEUDO_PROTEGIDO)).toBeTruthy();
  });

  it('outro cargo da operadora recebe acesso negado', () => {
    renderizarRotaProtegida(usuarioCom('GESTOR_FROTA', true));

    expect(screen.queryByText(CONTEUDO_PROTEGIDO)).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Acesso não permitido' })).toBeTruthy();
  });

  it('o ADMINISTRADOR de outra locadora recebe acesso negado', () => {
    renderizarRotaProtegida(usuarioCom('ADMINISTRADOR', false));

    expect(screen.queryByText(CONTEUDO_PROTEGIDO)).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Acesso não permitido' })).toBeTruthy();
  });
});
