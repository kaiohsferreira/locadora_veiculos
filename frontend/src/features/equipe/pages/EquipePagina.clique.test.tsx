// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AvisoProvider } from '@/components/ui';
import EquipePagina from './EquipePagina';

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

// API de mentira: a lista aplica os mesmos filtros que o servidor receberia (busca, cargo e situação).
const dados = vi.hoisted(() => {
  const pessoas = [
    {
      idFuncionario: 1,
      nome: 'Marina Costa',
      cpfMascarado: '341.***.***-12',
      matricula: 'MAT-0001',
      email: 'marina@rotasul.com.br',
      cargo: 'ADMINISTRADOR',
      ativo: true,
      dataAdmissao: '2024-10-01',
      dataAdmissaoStr: '01/10/2024',
      ehVoce: true,
    },
    {
      idFuncionario: 2,
      nome: 'Carlos Eduardo Silveira',
      cpfMascarado: '892.***.***-45',
      matricula: 'MAT-0102',
      email: 'carlos.silveira@rotasul.com.br',
      cargo: 'ATENDENTE',
      ativo: true,
      dataAdmissao: '2024-10-15',
      dataAdmissaoStr: '15/10/2024',
      ehVoce: false,
    },
    {
      idFuncionario: 3,
      nome: 'Luciano Ramos',
      cpfMascarado: '215.***.***-74',
      matricula: 'MAT-0089',
      email: 'luciano.ramos@rotasul.com.br',
      cargo: 'VENDEDOR',
      ativo: false,
      dataAdmissao: '2023-06-18',
      dataAdmissaoStr: '18/06/2023',
      ehVoce: false,
    },
  ];

  function consultar(filtro: { busca?: string; cargo?: string; ativo?: boolean }) {
    let itens = pessoas.filter((p) => filtro.ativo === undefined || p.ativo === filtro.ativo);
    if (filtro.cargo) itens = itens.filter((p) => p.cargo === filtro.cargo);
    if (filtro.busca) {
      const busca = filtro.busca.toLowerCase();
      itens = itens.filter((p) => [p.nome, p.cpfMascarado, p.matricula].some((v) => v.toLowerCase().includes(busca)));
    }
    return {
      data: {
        itens,
        total: itens.length,
        pagina: 1,
        tamanhoPagina: 20,
        totalAtivos: 2,
        totalInativos: 1,
        totalAdministradores: 1,
        totalCadastrados: 3,
      },
      isPending: false,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    };
  }

  return {
    pessoas,
    equipe: vi.fn((filtro: { busca?: string; cargo?: string; ativo?: boolean }) => consultar(filtro)),
    alterarSituacao: vi.fn(),
    editar: vi.fn(),
  };
});

vi.mock('@/features/equipe/hooks/useEquipe', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/equipe/hooks/useEquipe')>()),
  useEquipe: (filtro: { busca?: string; cargo?: string; ativo?: boolean }) => dados.equipe(filtro),
  useFuncionarioEquipe: (id: number | null) => ({
    data: dados.pessoas.find((p) => p.idFuncionario === id),
    isPending: false,
    isError: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/features/equipe/hooks/useAlterarSituacaoFuncionario', () => ({
  useAlterarSituacaoFuncionario: () => ({ mutate: dados.alterarSituacao, isPending: false, variables: undefined }),
}));
vi.mock('@/features/equipe/hooks/useCadastrarFuncionario', () => ({
  useCadastrarFuncionario: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/features/equipe/hooks/useEditarFuncionario', () => ({
  useEditarFuncionario: () => ({ mutateAsync: dados.editar, isPending: false }),
}));

function renderizar() {
  return render(
    <AvisoProvider>
      <EquipePagina />
    </AvisoProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

describe('Equipe (clique): busca, filtros e ações da linha', () => {
  it('buscar por nome reduz a lista e a consulta sai com a busca digitada', async () => {
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(screen.getByRole('button', { name: 'Todos' }));
    expect(screen.queryByText('Carlos Eduardo Silveira')).not.toBeNull();

    await usuario.type(screen.getByRole('searchbox', { name: 'Buscar por nome, CPF ou matrícula' }), 'Luciano');

    await waitFor(() => expect(screen.queryByText('Carlos Eduardo Silveira')).toBeNull());
    expect(screen.queryByText('Marina Costa')).toBeNull();
    expect(screen.queryByText('Luciano Ramos')).not.toBeNull();
    expect(dados.equipe).toHaveBeenLastCalledWith(expect.objectContaining({ busca: 'Luciano' }));
  });

  it('filtrar por cargo e por situação reduz a lista; sem resultado, mostra a mensagem de vazio', async () => {
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(screen.getByRole('button', { name: 'Todos' }));

    await usuario.selectOptions(screen.getByRole('combobox', { name: 'Cargo' }), 'VENDEDOR');
    expect(screen.queryByText('Carlos Eduardo Silveira')).toBeNull();
    expect(screen.queryByText('Luciano Ramos')).not.toBeNull();

    await usuario.click(screen.getByRole('button', { name: 'Ativos' }));
    expect(screen.queryByText('Luciano Ramos')).toBeNull();
    expect(screen.queryByText('Nenhum funcionário encontrado.')).not.toBeNull();
  });

  it('Desativar pede confirmação e só chama a API depois de confirmar', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(screen.getByRole('button', { name: 'Desativar Carlos Eduardo Silveira' }));
    expect(screen.queryByText('Desativar acesso de Carlos Eduardo Silveira?')).not.toBeNull();
    expect(dados.alterarSituacao).not.toHaveBeenCalled();

    await usuario.click(screen.getByRole('button', { name: 'Desativar acesso' }));
    expect(dados.alterarSituacao).toHaveBeenCalledWith({ idFuncionario: 2, ativo: false }, expect.any(Object));
  });

  it('Reativar chama a API com ativo verdadeiro para a pessoa da linha', async () => {
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(screen.getByRole('button', { name: 'Todos' }));

    await usuario.click(screen.getByRole('button', { name: 'Reativar Luciano Ramos' }));

    expect(dados.alterarSituacao).toHaveBeenCalledWith({ idFuncionario: 3, ativo: true }, expect.any(Object));
  });

  it('na própria linha aparece "Sua conta", não há Desativar, mas Editar continua', () => {
    renderizar();

    expect(screen.queryByText('Sua conta')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Desativar Marina Costa' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar Marina Costa' })).not.toBeNull();
  });

  it('Editar abre o formulário com os dados da pessoa', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(screen.getByRole('button', { name: 'Editar Carlos Eduardo Silveira' }));

    expect(screen.queryByText('Editar funcionário')).not.toBeNull();
    expect((screen.getByRole('textbox', { name: /Nome completo/ }) as HTMLInputElement).value).toBe('Carlos Eduardo Silveira');
    expect((screen.getByRole('textbox', { name: /Matrícula/ }) as HTMLInputElement).value).toBe('MAT-0102');
    expect((screen.getByRole('textbox', { name: /CPF/ }) as HTMLInputElement).value).toBe('892.***.***-45');
  });
});
