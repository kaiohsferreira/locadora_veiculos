// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AvisoProvider } from '@/components/ui';
import { MENSAGENS_COBRANCAS_EXTRAS as M } from '@/lib/mensagensCobrancasExtras';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { ErroApi } from '@/types/api';
import type { UsuarioSessao } from '@/types/autenticacao';
import ConfiguracoesCobrancasPagina from './ConfiguracoesCobrancasPagina';

// jsdom não tem showModal/close no <dialog>: o polyfill só reflete o atributo open (o Modal e a Gaveta dependem dele).
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
}
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
}

// API de mentira com estado: salvar e desativar mudam a lista que a tela lê de novo.
const api = vi.hoisted(() => {
  const bases = [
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
    {
      idConfiguracao: 4,
      idCategoria: 2,
      categoriaNome: 'Luxo',
      versao: 1,
      baseFranquia: 'POR_DIARIA',
      franquiaKm: 250,
      valorKmExcedente: 3,
      valorTanqueCompleto: 400,
      toleranciaAtrasoMinutos: 60,
      unidadeAtraso: 'DIARIA',
      fracionamentoAtraso: 'INICIADA',
      valorUnidadeAtraso: 150,
      baseAvarias: 'ESTIMATIVA_VISTORIA',
      updatedAtStr: '02/12/2026',
    },
  ];
  const estado = { itens: bases.map((i) => ({ ...i })) };
  return {
    bases,
    estado,
    salvar: vi.fn(async (variaveis: { id: number | null; dados: { franquiaKm: number; valorKmExcedente: number }; versaoEsperada?: number }) => {
      const politica = estado.itens.find((i) => i.idConfiguracao === variaveis.id);
      if (politica) {
        politica.franquiaKm = variaveis.dados.franquiaKm;
        politica.valorKmExcedente = variaveis.dados.valorKmExcedente;
        politica.versao += 1;
      }
    }),
    desativar: vi.fn(async (_id: number) => undefined),
  };
});

vi.mock('@/features/frota/hooks/useCategorias', () => ({
  useCategorias: () => ({
    data: {
      itens: [
        { idCategoria: 1, nome: 'Econômico' },
        { idCategoria: 2, nome: 'Luxo' },
      ],
    },
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/hooks/useTituloDocumento', () => ({ useTituloDocumento: () => undefined }));
vi.mock('./useConfiguracoesCobrancas', () => ({
  useConfiguracoesCobrancas: () => ({
    data: { pagina: 1, tamanhoPagina: 10, total: api.estado.itens.length, itens: api.estado.itens },
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useConfiguracaoCobrancas: (id: number | null) => ({
    isPending: false,
    isError: false,
    data: api.estado.itens.find((i) => i.idConfiguracao === id),
    refetch: vi.fn(),
  }),
  useSalvarConfiguracaoCobrancas: () => ({ isPending: false, mutateAsync: api.salvar }),
  useDesativarConfiguracaoCobrancas: () => ({ isPending: false, mutateAsync: api.desativar }),
}));

const ADMINISTRADOR_DA_LOCADORA: UsuarioSessao = { nome: 'Marina', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaOperadora: false };
// Equipe da plataforma: a única situação em que as regras atuais de permissão tiram a edição (somenteConsulta).
const EQUIPE_DA_PLATAFORMA: UsuarioSessao = {
  nome: 'Dono',
  perfil: 'funcionario',
  cargo: 'ADMINISTRADOR',
  empresaOperadora: true,
  equipeSuporteAutovia: true,
};

function renderizar(usuario: UsuarioSessao) {
  const valor: AutenticacaoContextoValor = {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
  return render(
    <AutenticacaoContexto.Provider value={valor}>
      <AvisoProvider>
        <ConfiguracoesCobrancasPagina />
      </AvisoProvider>
    </AutenticacaoContexto.Provider>,
  );
}

/** Texto do título do elemento que tem o foco agora (o foco do painel vai ao h2 dele). */
function textoComFoco(): string | null {
  return document.activeElement?.textContent ?? null;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.estado.itens = api.bases.map((i) => ({ ...i }));
});

afterEach(cleanup);

describe('Cobranças extras (clique): lista, painel de edição e ações', () => {
  it('clicar na categoria abre o painel Editar política com os valores daquela política', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);

    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    expect(screen.queryByRole('heading', { name: 'Editar política' })).not.toBeNull();
    expect(screen.queryByText('Econômico. Ao salvar, a política passa para a versão 3.')).not.toBeNull();
    expect((screen.getByRole('textbox', { name: /Franquia de km/ }) as HTMLInputElement).value).toBe('100');
    expect((screen.getByRole('textbox', { name: /Valor por km excedente/ }) as HTMLInputElement).value).toBe('1');
  });

  it('salvar chama a API com o corpo da política e a lista mostra o valor novo', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);
    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    const franquia = screen.getByRole('textbox', { name: /Franquia de km/ });
    await usuario.clear(franquia);
    await usuario.type(franquia, '150');
    await usuario.click(screen.getByRole('button', { name: 'Salvar nova versão' }));

    await waitFor(() =>
      expect(api.salvar).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 3,
          versaoEsperada: 2,
          dados: expect.objectContaining({ idCategoria: 1, baseFranquia: 'TOTAL', franquiaKm: 150, valorKmExcedente: 1 }),
        }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Editar política' })).toBeNull());
    expect(screen.queryByText('150 km no total')).not.toBeNull();
  });

  it('Nova política abre o formulário vazio', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);

    await usuario.click(screen.getByRole('button', { name: 'Nova política' }));

    expect(screen.queryByRole('heading', { name: 'Nova política' })).not.toBeNull();
    expect((screen.getByRole('textbox', { name: /Franquia de km/ }) as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('button', { name: 'Salvar política' })).not.toBeNull();
  });

  it('Desativar no painel pede confirmação e só chama a API depois de confirmar', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);
    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    await usuario.click(screen.getByRole('button', { name: 'Desativar' }));
    expect(screen.queryByText('Desativar a política de Econômico? Novas apurações exigirão uma política ativa. Apurações existentes serão preservadas.')).not.toBeNull();
    expect(api.desativar).not.toHaveBeenCalled();

    await usuario.click(screen.getByRole('button', { name: 'Confirmar desativação' }));
    expect(api.desativar).toHaveBeenCalledWith(3);
  });

  it('equipe da plataforma não vê Nova política nem botão de editar a categoria', () => {
    renderizar(EQUIPE_DA_PLATAFORMA);

    expect(screen.queryByRole('button', { name: 'Nova política' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Editar política de/ })).toBeNull();
    expect(screen.queryByRole('cell', { name: 'Econômico' })).not.toBeNull();
  });
});

describe('Cobranças extras (clique): foco, painel nomeado e linha marcada', () => {
  it('o painel tem nome (o título dele) e a linha aberta fica marcada com aria-current', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);

    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    expect(screen.queryByRole('complementary', { name: 'Editar política' })).not.toBeNull();
    expect(screen.getByRole('row', { name: /Econômico/ }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('row', { name: /Luxo/ }).getAttribute('aria-current')).toBeNull();
  });

  it('abrir a categoria leva o foco ao título do painel', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);

    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    expect(textoComFoco()).toBe('Editar política');
  });

  it('Nova política leva o foco ao título do painel', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);

    await usuario.click(screen.getByRole('button', { name: 'Nova política' }));

    expect(textoComFoco()).toBe('Nova política');
  });

  it('Desativar leva o foco ao título da confirmação', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);
    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    await usuario.click(screen.getByRole('button', { name: 'Desativar' }));

    expect(textoComFoco()).toBe('Confirmar desativação');
  });

  it('cancelar a edição devolve o foco ao título do painel vazio, e a API não é chamada', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);
    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    await usuario.click(screen.getByRole('button', { name: M.cancelarEdicao }));

    expect(screen.queryByRole('heading', { name: 'Editar política' })).toBeNull();
    expect(textoComFoco()).toBe(M.asideVazioTitulo);
    expect(api.salvar).not.toHaveBeenCalled();
  });

  it('Salvar leva o foco ao título antes do envio; conflito 409 mantém o painel, avisa e oferece recarregar', async () => {
    api.salvar.mockRejectedValueOnce(new ErroApi({ status: 409, mensagem: 'Versão mudou.' }));
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);
    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    await usuario.click(screen.getByRole('button', { name: 'Salvar nova versão' }));

    await waitFor(() => expect(api.salvar).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryAllByText(M.configConflito).length).toBeGreaterThan(0));
    expect(screen.queryByRole('heading', { name: 'Editar política' })).not.toBeNull();
    expect(screen.queryByRole('button', { name: M.formRecarregarDados })).not.toBeNull();
    expect(textoComFoco()).toBe('Editar política');
  });

  it('trocar de categoria troca os valores do painel e move o foco para o novo título', async () => {
    const usuario = userEvent.setup();
    renderizar(ADMINISTRADOR_DA_LOCADORA);
    await usuario.click(screen.getByRole('button', { name: 'Editar política de Econômico' }));

    await usuario.click(screen.getByRole('button', { name: 'Editar política de Luxo' }));

    expect((screen.getByRole('textbox', { name: /Franquia de km/ }) as HTMLInputElement).value).toBe('250');
    expect(screen.queryByText('Luxo. Ao salvar, a política passa para a versão 2.')).not.toBeNull();
    expect(screen.getByRole('row', { name: /Luxo/ }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('row', { name: /Econômico/ }).getAttribute('aria-current')).toBeNull();
    expect(textoComFoco()).toBe('Editar política');
  });
});
