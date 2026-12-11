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

/** Cabeçalho do layout numa rota: a da plataforma mostra os itens da plataforma; a da locadora, só o link para ela. */
function menuDe(usuario: UsuarioSessao, rota: string = CAMINHOS.plataformaVisaoGeral): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[rota]}>
        <Routes>
          <Route element={<LayoutBackOffice />}>
            <Route path="*" element={<p>Conteúdo</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

const LINK_IR_PLATAFORMA = '>Administração da plataforma</a>';
const LINK_VOLTAR_LOCADORA = '>Back office da locadora</a>';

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
  it('na rota da plataforma, aparece para o ADMINISTRADOR da empresa operadora, com aria-current na rota', () => {
    const marcado = menuDe(usuarioCom('ADMINISTRADOR', true), CAMINHOS.plataformaLocadoras);
    expect(marcado).toContain(ITEM_LOCADORAS);
    expect(marcado).toMatch(new RegExp(`aria-current="page"[^>]*${ITEM_LOCADORAS}`));
  });

  it('na rota da locadora, quem vê os dois mundos vê o link para a plataforma e não o item', () => {
    const marcado = menuDe(usuarioCom('ADMINISTRADOR', true), CAMINHOS.visaoGeral);
    expect(marcado).not.toContain(ITEM_LOCADORAS);
    expect(marcado).toContain(LINK_IR_PLATAFORMA);
  });

  it('não aparece na plataforma para o ADMINISTRADOR de locadora comum, e sem link', () => {
    const marcado = menuDe(usuarioCom('ADMINISTRADOR', false), CAMINHOS.plataformaLocadoras);
    expect(marcado).not.toContain(ITEM_LOCADORAS);
    expect(marcado).not.toContain(LINK_VOLTAR_LOCADORA);
    expect(menuDe(usuarioCom('ADMINISTRADOR', false), CAMINHOS.visaoGeral)).not.toContain(LINK_IR_PLATAFORMA);
  });

  it('não aparece na plataforma para funcionário da operadora que não é ADMINISTRADOR, e sem link', () => {
    const marcado = menuDe(usuarioCom('GESTOR_FROTA', true), CAMINHOS.plataformaLocadoras);
    expect(marcado).not.toContain(ITEM_LOCADORAS);
    expect(marcado).not.toContain(LINK_VOLTAR_LOCADORA);
    expect(menuDe(usuarioCom('GESTOR_FROTA', true), CAMINHOS.visaoGeral)).not.toContain(LINK_IR_PLATAFORMA);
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
