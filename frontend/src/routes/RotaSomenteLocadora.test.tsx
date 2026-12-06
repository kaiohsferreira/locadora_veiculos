import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { UsuarioSessao } from '@/types/autenticacao';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from './autenticacao/AutenticacaoContexto';
import { RotaSomenteLocadora } from './RotaSomenteLocadora';

const MENSAGEM_CONTEUDO = 'Conteúdo do cadastro';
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
      <MemoryRouter initialEntries={['/back-office/frota/veiculos/novo']}>
        <Routes>
          <Route element={<RotaSomenteLocadora />}>
            <Route path="/back-office/frota/veiculos/novo" element={<p>{MENSAGEM_CONTEUDO}</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

describe('RotaSomenteLocadora: a equipe da plataforma não abre o que é só das locadoras', () => {
  it('a equipe da plataforma (AUTOVIA da operadora) vê acesso não permitido', () => {
    const marcado = renderizarRota({
      nome: 'Equipe',
      perfil: 'funcionario',
      cargo: 'GESTOR_FROTA',
      empresaOperadora: true,
      equipeSuporteAutovia: true,
    });

    expect(marcado).toContain(TITULO_NEGADO);
    expect(marcado).not.toContain(MENSAGEM_CONTEUDO);
  });

  it('funcionário de locadora comum passa', () => {
    const marcado = renderizarRota({ nome: 'Ana', perfil: 'funcionario', cargo: 'GESTOR_FROTA', empresaOperadora: false });

    expect(marcado).toContain(MENSAGEM_CONTEUDO);
    expect(marcado).not.toContain(TITULO_NEGADO);
  });

  it('ADMINISTRADOR da operadora de tipo LOCADORA passa (não é equipe)', () => {
    const marcado = renderizarRota({
      nome: 'Dono',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaOperadora: true,
      equipeSuporteAutovia: false,
    });

    expect(marcado).toContain(MENSAGEM_CONTEUDO);
  });

  it('sessão antiga, sem o campo, passa como antes', () => {
    const marcado = renderizarRota({ nome: 'Ana', perfil: 'funcionario', cargo: 'ATENDENTE' });

    expect(marcado).toContain(MENSAGEM_CONTEUDO);
  });

  it('com a autenticação ignorada (só no npm run dev), libera como as outras guardas', () => {
    const marcado = renderizarRota(null, true);

    expect(marcado).toContain(MENSAGEM_CONTEUDO);
  });
});
