import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AvisoProvider } from '@/components/ui';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import ConfiguracoesCobrancasPagina from './ConfiguracoesCobrancasPagina';

// Os dados e as ações vêm mockados: o teste lê só o que a tela mostra para a equipe e para quem não é da equipe.
const dados = vi.hoisted(() => ({
  lista: {
    pagina: 1,
    tamanhoPagina: 10,
    total: 1,
    itens: [
      {
        idConfiguracao: 3,
        idCategoria: 1,
        categoriaNome: 'Econômico',
        versao: 2,
        baseFranquia: 'TOTAL',
        franquiaKm: 100,
        valorKmExcedente: 1,
        valorTanqueCompleto: 300,
        toleranciaAtrasoMinutos: 30,
        unidadeAtraso: 'HORA',
        fracionamentoAtraso: 'PROPORCIONAL',
        valorUnidadeAtraso: 20,
        baseAvarias: 'ESTIMATIVA_VISTORIA',
        updatedAtStr: '01/12/2026',
      },
    ],
  },
}));

vi.mock('@/features/frota/hooks/useCategorias', () => ({
  useCategorias: () => ({ data: { itens: [] }, isPending: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('@/hooks/useTituloDocumento', () => ({ useTituloDocumento: () => undefined }));
vi.mock('./useConfiguracoesCobrancas', () => ({
  useConfiguracoesCobrancas: () => ({ data: dados.lista, isPending: false, isError: false, isFetching: false, refetch: vi.fn() }),
  useConfiguracaoCobrancas: () => ({ isPending: false, isError: false, data: undefined, refetch: vi.fn() }),
  useSalvarConfiguracaoCobrancas: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useDesativarConfiguracaoCobrancas: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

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

function renderizar(usuario: UsuarioSessao): string {
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={contextoCom(usuario)}>
      <AvisoProvider>
        <ConfiguracoesCobrancasPagina />
      </AvisoProvider>
    </AutenticacaoContexto.Provider>,
  );
}

const ADMINISTRADOR_DA_LOCADORA: UsuarioSessao = {
  nome: 'Marina',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaOperadora: false,
};

const EQUIPE_DA_PLATAFORMA: UsuarioSessao = {
  nome: 'Dono',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaOperadora: true,
  equipeSuporteAutovia: true,
};

describe('tela de cobranças extras: a equipe da plataforma só consulta', () => {
  it('a equipe vê a lista, sem nova política, editar nem desativar', () => {
    const html = renderizar(EQUIPE_DA_PLATAFORMA);

    expect(html).toContain('Políticas cadastradas');
    expect(html).toContain('Econômico');
    expect(html).not.toContain('>Nova política<');
    expect(html).not.toContain('aria-label="Editar política');
    expect(html).not.toContain('aria-label="Desativar política');
    expect(html).not.toContain('Confirmar desativação');
  });

  it('a equipe não vê o formulário de gravação nem o texto de instrução para alterar', () => {
    const html = renderizar(EQUIPE_DA_PLATAFORMA);

    expect(html).not.toContain('Salvar política');
    expect(html).not.toContain('Cancelar edição');
    expect(html).not.toContain('Defina as regras da locadora');
    expect(html).not.toContain('<form');
  });

  it('o administrador da locadora continua com as ações de sempre', () => {
    const html = renderizar(ADMINISTRADOR_DA_LOCADORA);

    expect(html).toContain('>Nova política<');
    expect(html).toContain('aria-label="Editar política de Econômico"');
    expect(html).toContain('Defina as regras da locadora');
  });

  it('o administrador começa sem política escolhida: o painel pede a seleção e não tem Desativar na linha', () => {
    const html = renderizar(ADMINISTRADOR_DA_LOCADORA);

    expect(html).toContain('Selecione uma política na lista para editá-la');
    expect(html).not.toContain('aria-label="Desativar política');
    expect(html).not.toContain('Confirmar desativação');
  });

  it('a lista mostra a franquia, o tanque, a tolerância, o atraso e a versão com a data', () => {
    const html = renderizar(ADMINISTRADOR_DA_LOCADORA);

    expect(html).toContain('100 km no total');
    expect(html).toContain('30 min');
    expect(html).toContain('v2');
    expect(html).toContain('desde 01/12/2026');
  });
});
