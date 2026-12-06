import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { UsuarioSessao } from '@/types/autenticacao';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from './autenticacao/AutenticacaoContexto';
import { RotaPlataforma } from './RotaPlataforma';

const MENSAGEM_CONTEUDO = 'Conteúdo da plataforma';
const TITULO_NEGADO = 'Acesso não permitido';

function contextoCom(usuario: UsuarioSessao | null, autenticacaoIgnorada = false): AutenticacaoContextoValor {
  return {
    usuario,
    autenticado: usuario !== null,
    autenticacaoIgnorada,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => usuario !== null && perfis.includes(usuario.perfil),
  };
}

function renderizarRota(usuario: UsuarioSessao | null, autenticacaoIgnorada = false): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario, autenticacaoIgnorada)}>
      <MemoryRouter initialEntries={['/back-office/plataforma/categorias']}>
        <Routes>
          <Route element={<RotaPlataforma />}>
            <Route path="/back-office/plataforma/categorias" element={<p>{MENSAGEM_CONTEUDO}</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

describe('RotaPlataforma: abre só para ADMINISTRADOR da equipe de suporte (operadora e AUTOVIA)', () => {
  it('ADMINISTRADOR da equipe AUTOVIA da operadora entra', () => {
    const marcado = renderizarRota({
      nome: 'Dono',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaOperadora: true,
      equipeSuporteAutovia: true,
    });

    expect(marcado).toContain(MENSAGEM_CONTEUDO);
    expect(marcado).not.toContain(TITULO_NEGADO);
  });

  it('ADMINISTRADOR de locadora comum vê acesso não permitido', () => {
    const marcado = renderizarRota({
      nome: 'Marina',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaOperadora: false,
    });

    expect(marcado).toContain(TITULO_NEGADO);
    expect(marcado).not.toContain(MENSAGEM_CONTEUDO);
  });

  it('ADMINISTRADOR da operadora de tipo LOCADORA vê acesso não permitido', () => {
    const marcado = renderizarRota({
      nome: 'Dono da locadora da operadora',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaOperadora: true,
      equipeSuporteAutovia: false,
    });

    expect(marcado).toContain(TITULO_NEGADO);
    expect(marcado).not.toContain(MENSAGEM_CONTEUDO);
  });

  it('sessão antiga, sem o campo equipeSuporteAutovia, vê acesso não permitido', () => {
    const marcado = renderizarRota({
      nome: 'Dono',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaOperadora: true,
    });

    expect(marcado).toContain(TITULO_NEGADO);
  });

  it('funcionário da equipe AUTOVIA que não é ADMINISTRADOR vê acesso não permitido', () => {
    const marcado = renderizarRota({
      nome: 'Equipe',
      perfil: 'funcionario',
      cargo: 'GESTOR_FROTA',
      empresaOperadora: true,
      equipeSuporteAutovia: true,
    });

    expect(marcado).toContain(TITULO_NEGADO);
  });

  it('sem sessão, nega', () => {
    expect(renderizarRota(null)).toContain(TITULO_NEGADO);
  });

  it('com a autenticação ignorada (só no npm run dev), libera como as outras guardas', () => {
    const marcado = renderizarRota(null, true);

    expect(marcado).toContain(MENSAGEM_CONTEUDO);
  });
});
