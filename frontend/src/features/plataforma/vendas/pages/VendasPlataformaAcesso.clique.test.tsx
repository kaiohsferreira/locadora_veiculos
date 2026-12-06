// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LayoutBackOffice } from '@/layouts/LayoutBackOffice';
import { RotaPlataforma } from '@/routes/RotaPlataforma';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import { MENSAGEM_COMPRAS_MENU_ALUGUEIS, MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';

afterEach(() => cleanup());

const ITEM_VENDAS = `href="${CAMINHOS.plataformaVendas}"`;
const CONTEUDO_PROTEGIDO = 'conteudo protegido de vendas';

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

/** Tela de vendas protegida pela guarda real (RotaPlataforma), com um conteúdo de teste dentro. */
function protegidoPara(usuario: UsuarioSessao): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[CAMINHOS.plataformaVendasSeminovos]}>
        <Routes>
          <Route element={<RotaPlataforma />}>
            <Route path={CAMINHOS.plataformaVendasSeminovos} element={<p>{CONTEUDO_PROTEGIDO}</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

describe('menu: "Vendas das locadoras" no grupo Plataforma', () => {
  it('aparece para o ADMINISTRADOR da empresa operadora, logo depois de "Aluguéis das locadoras"', () => {
    const html = menuDe(usuarioCom('ADMINISTRADOR', true));
    expect(html).toContain(ITEM_VENDAS);
    expect(html.indexOf(`>${MENSAGEM_COMPRAS_MENU_VENDAS}<`)).toBeGreaterThan(html.indexOf(`>${MENSAGEM_COMPRAS_MENU_ALUGUEIS}<`));
  });

  it('não aparece para o ADMINISTRADOR de locadora comum', () => {
    expect(menuDe(usuarioCom('ADMINISTRADOR', false))).not.toContain(ITEM_VENDAS);
  });

  it('não aparece para funcionário da operadora que não é ADMINISTRADOR', () => {
    expect(menuDe(usuarioCom('GESTOR_FROTA', true))).not.toContain(ITEM_VENDAS);
  });
});

describe('guarda: telas de vendas só para o ADMINISTRADOR da operadora', () => {
  it('o administrador da operadora vê o conteúdo da tela de vendas', () => {
    expect(protegidoPara(usuarioCom('ADMINISTRADOR', true))).toContain(CONTEUDO_PROTEGIDO);
  });

  it('funcionário da operadora que não é ADMINISTRADOR não vê o conteúdo', () => {
    expect(protegidoPara(usuarioCom('GESTOR_FROTA', true))).not.toContain(CONTEUDO_PROTEGIDO);
  });

  it('administrador de locadora comum não vê o conteúdo', () => {
    expect(protegidoPara(usuarioCom('ADMINISTRADOR', false))).not.toContain(CONTEUDO_PROTEGIDO);
  });
});
