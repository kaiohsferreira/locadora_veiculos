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

/** Cabeçalho do layout numa rota: a da plataforma mostra os itens da plataforma; a da locadora, só o link para ela. */
function menuDe(usuario: UsuarioSessao, rota: string = CAMINHOS.plataformaVisaoGeral): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[rota]}>
        <LayoutBackOffice />
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

const LINK_IR_PLATAFORMA = '>Administração da plataforma</a>';
const LINK_VOLTAR_LOCADORA = '>Back office da locadora</a>';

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
  it('na rota da plataforma, aparece para o ADMINISTRADOR da operadora, logo depois de "Aluguéis", com aria-current na rota', () => {
    const html = menuDe(usuarioCom('ADMINISTRADOR', true), CAMINHOS.plataformaVendasSeminovos);
    expect(html).toContain(ITEM_VENDAS);
    expect(html.indexOf(`>${MENSAGEM_COMPRAS_MENU_VENDAS}<`)).toBeGreaterThan(html.indexOf(`>${MENSAGEM_COMPRAS_MENU_ALUGUEIS}<`));
    expect(html).toMatch(new RegExp(`aria-current="page"[^>]*${ITEM_VENDAS}`));
  });

  it('na rota da locadora, quem vê os dois mundos vê o link para a plataforma e não o item', () => {
    const html = menuDe(usuarioCom('ADMINISTRADOR', true), CAMINHOS.visaoGeral);
    expect(html).not.toContain(ITEM_VENDAS);
    expect(html).toContain(LINK_IR_PLATAFORMA);
  });

  it('não aparece na plataforma para o ADMINISTRADOR de locadora comum, e sem link', () => {
    const html = menuDe(usuarioCom('ADMINISTRADOR', false), CAMINHOS.plataformaVendasSeminovos);
    expect(html).not.toContain(ITEM_VENDAS);
    expect(html).not.toContain(LINK_VOLTAR_LOCADORA);
  });

  it('não aparece na plataforma para funcionário da operadora que não é ADMINISTRADOR, e sem link para a locadora', () => {
    const html = menuDe(usuarioCom('GESTOR_FROTA', true), CAMINHOS.plataformaVendasSeminovos);
    expect(html).not.toContain(ITEM_VENDAS);
    expect(html).not.toContain(LINK_VOLTAR_LOCADORA);
    expect(menuDe(usuarioCom('GESTOR_FROTA', true), CAMINHOS.visaoGeral)).not.toContain(LINK_IR_PLATAFORMA);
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
