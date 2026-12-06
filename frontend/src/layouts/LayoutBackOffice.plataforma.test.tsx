import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import { CAMINHOS } from '@/routes/caminhos';
import { LayoutBackOffice } from './LayoutBackOffice';

const GRUPO_PLATAFORMA = 'aria-label="Plataforma"';
const ITEM_CATEGORIAS = `href="${CAMINHOS.plataformaCategorias}"`;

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

function renderizarMenu(usuario: UsuarioSessao): string {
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

describe('menu do back office: grupo Plataforma', () => {
  it('aparece para o ADMINISTRADOR da empresa operadora, com o item Categorias', () => {
    const html = renderizarMenu({ nome: 'Dono', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: true, equipeSuporteAutovia: true });

    expect(html).toContain(GRUPO_PLATAFORMA);
    expect(html).toContain(ITEM_CATEGORIAS);
    expect(html).toContain('>Categorias<');
  });

  it('não aparece para o ADMINISTRADOR de locadora comum (nem o grupo vazio)', () => {
    const html = renderizarMenu({ nome: 'Marina', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: false });

    expect(html).not.toContain(GRUPO_PLATAFORMA);
    expect(html).not.toContain(ITEM_CATEGORIAS);
    expect(html).toContain('aria-label="Administração"');
  });

  it('"Vendas das locadoras" aparece depois de "Aluguéis das locadoras", só para o ADMINISTRADOR da operadora', () => {
    const html = renderizarMenu({ nome: 'Dono', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: true, equipeSuporteAutovia: true });

    expect(html).toContain(`href="${CAMINHOS.plataformaVendas}"`);
    expect(html.indexOf('>Aluguéis das locadoras<')).toBeGreaterThan(-1);
    expect(html.indexOf('>Vendas das locadoras<')).toBeGreaterThan(html.indexOf('>Aluguéis das locadoras<'));

    const locadora = renderizarMenu({ nome: 'Marina', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: false });
    expect(locadora).not.toContain(`href="${CAMINHOS.plataformaVendas}"`);
  });

  it('"Visão da plataforma" é o primeiro item do grupo, antes de Categorias, e leva à visão', () => {
    const html = renderizarMenu({ nome: 'Dono', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: true, equipeSuporteAutovia: true });

    expect(html).toContain(`href="${CAMINHOS.plataformaVisaoGeral}"`);
    expect(html.indexOf('>Visão da plataforma<')).toBeGreaterThan(-1);
    expect(html.indexOf('>Visão da plataforma<')).toBeLessThan(html.indexOf('>Categorias<'));
  });

  it('não aparece para o ADMINISTRADOR da operadora de tipo LOCADORA (sem a equipe AUTOVIA)', () => {
    const html = renderizarMenu({
      nome: 'Dono da locadora da operadora',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaOperadora: true,
      equipeSuporteAutovia: false,
    });

    expect(html).not.toContain(GRUPO_PLATAFORMA);
    expect(html).not.toContain(ITEM_CATEGORIAS);
  });

  it('não aparece para funcionário da operadora que não é ADMINISTRADOR', () => {
    const html = renderizarMenu({ nome: 'Equipe', perfil: 'funcionario', cargo: 'GESTOR_FROTA', empresaOperadora: true });

    expect(html).not.toContain(GRUPO_PLATAFORMA);
    expect(html).not.toContain(ITEM_CATEGORIAS);
  });
});
