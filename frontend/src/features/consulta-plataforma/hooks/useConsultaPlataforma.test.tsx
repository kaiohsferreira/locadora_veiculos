import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import { useConsultaPlataforma } from './useConsultaPlataforma';

// As opções vêm mockadas: o teste lê só a regra do hook (id da URL, equipe e erro), não a rede.
const estado = vi.hoisted(() => ({ comErro: false }));
vi.mock('./useOpcoesLocadoras', () => ({
  useOpcoesLocadoras: () =>
    estado.comErro
      ? { data: undefined, isError: true, error: new Error('Falha de teste') }
      : { data: undefined, isError: false, error: null },
}));

function contextoCom(usuario: UsuarioSessao | null): AutenticacaoContextoValor {
  return {
    usuario,
    autenticado: usuario !== null,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => usuario !== null && perfis.includes(usuario.perfil),
  };
}

function Sonda() {
  const consulta = useConsultaPlataforma();
  return <span>{`${String(consulta.ativo)}|${consulta.idLocadora ?? 'todas'}`}</span>;
}

function renderizar(usuario: UsuarioSessao | null, rota: string, comErro = false): string {
  estado.comErro = comErro;
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <MemoryRouter initialEntries={[rota]}>
        <Sonda />
      </MemoryRouter>
    </AutenticacaoContexto.Provider>,
  );
}

const EQUIPE: UsuarioSessao = {
  nome: 'Equipe',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaOperadora: true,
  equipeSuporteAutovia: true,
};

describe('useConsultaPlataforma: o filtro vale só para a equipe, e o id vem da URL', () => {
  it('a equipe lê a locadora de ?locadora=ID', () => {
    expect(renderizar(EQUIPE, '/x?locadora=2')).toContain('true|2');
  });

  it('a equipe sem ?locadora vê "Todas"', () => {
    expect(renderizar(EQUIPE, '/x')).toContain('true|todas');
  });

  it('valor inválido em ?locadora vale "Todas"', () => {
    expect(renderizar(EQUIPE, '/x?locadora=007')).toContain('true|todas');
    expect(renderizar(EQUIPE, '/x?locadora=abc')).toContain('true|todas');
  });

  it('se as opções falharam, a lista segue em "Todas", mesmo com ?locadora=ID', () => {
    expect(renderizar(EQUIPE, '/x?locadora=2', true)).toContain('true|todas');
  });

  it('locadora comum: não é equipe e ignora ?locadora', () => {
    const locadora: UsuarioSessao = { nome: 'Ana', perfil: 'funcionario', cargo: 'GESTOR_FROTA', empresaOperadora: false };

    expect(renderizar(locadora, '/x?locadora=2')).toContain('false|todas');
  });

  it('sessão antiga, sem equipeSuporteAutovia, não é equipe', () => {
    const antiga: UsuarioSessao = { nome: 'Dono', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: true };

    expect(renderizar(antiga, '/x?locadora=2')).toContain('false|todas');
  });
});
