// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LayoutBackOffice } from '@/layouts/LayoutBackOffice';
import { RotaPlataforma } from '@/routes/RotaPlataforma';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';

afterEach(() => cleanup());

const ITEM_VISAO_GERAL = `href="${CAMINHOS.plataformaVisaoGeral}"`;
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

/** Cabeçalho do layout numa rota; o item da visão geral aparece só quando a equipe da plataforma está logada. */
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

function renderizarRotaProtegida(usuario: UsuarioSessao) {
  return render(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[CAMINHOS.plataformaVisaoGeral]}>
        <Routes>
          <Route element={<RotaPlataforma />}>
            <Route path={CAMINHOS.plataformaVisaoGeral} element={<p>{CONTEUDO_PROTEGIDO}</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

describe('menu: item Visão geral no grupo Plataforma', () => {
  it('aparece para o ADMINISTRADOR da empresa operadora', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', true))).toContain(ITEM_VISAO_GERAL);
  });

  it('não aparece para o ADMINISTRADOR de locadora comum', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', false))).not.toContain(ITEM_VISAO_GERAL);
  });

  it('não aparece para funcionário da operadora que não é da equipe de administração', () => {
    expect(menuDe(usuarioCom('GESTOR_FROTA', true))).not.toContain(ITEM_VISAO_GERAL);
  });
});

describe('guarda RotaPlataforma: rota da visão geral', () => {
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
