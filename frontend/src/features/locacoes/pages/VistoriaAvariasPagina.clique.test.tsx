// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useNavigate } from 'react-router-dom';
import { renderizarComoFuncionario } from '@/test/clique';
import type { ContextoVistoriaEntrada } from '@/types/vistorias';
import { useRegistrarVistoriaEntrada, useVistoriaEntrada } from '../hooks/useVistoriaEntrada';
import { useAvariasPaginadasVistoria, useAvariasVistoria, useEnvioAvarias, useVeiculoDaVistoria } from '../vistoria/useAvariasVistoria';
import VistoriaAvariasPagina from './VistoriaAvariasPagina';

vi.mock('../hooks/useVistoriaEntrada', () => ({
  useVistoriaEntrada: vi.fn(),
  useRegistrarVistoriaEntrada: vi.fn(),
}));
vi.mock('../vistoria/useAvariasVistoria', () => ({
  useAvariasVistoria: vi.fn(),
  useAvariasPaginadasVistoria: vi.fn(),
  useVeiculoDaVistoria: vi.fn(),
  useEnvioAvarias: vi.fn(),
}));

type Consulta = ReturnType<typeof useVistoriaEntrada>;
type Registro = ReturnType<typeof useRegistrarVistoriaEntrada>;
type PaginaAvarias = ReturnType<typeof useAvariasPaginadasVistoria>;
type Avarias = ReturnType<typeof useAvariasVistoria>;
type Veiculo = ReturnType<typeof useVeiculoDaVistoria>;
type Envio = ReturnType<typeof useEnvioAvarias>;

const CONTEXTO: ContextoVistoriaEntrada = {
  locacao: {
    idLocacao: 42, idReserva: 8, idCliente: 9, idVeiculo: 3, status: 'EM_ANDAMENTO',
    dataRetiradaStr: '17/11/2026 09:00', dataDevolucaoPrevistaStr: '19/11/2026 09:00', kmSaida: 12000,
  },
  vistoria: null,
};

function envioVazio(): Envio {
  return {
    locais: [], enviando: false, progresso: null, falhou: false,
    adicionar: vi.fn(), redefinir: vi.fn(), marcarNaoEnviadas: vi.fn(), enviarPendentes: vi.fn(), tentarDeNovo: vi.fn(), substituirFotoGravada: vi.fn(),
  };
}

/** Hooks da tela sem vistoria registrada: a mesma resposta para qualquer locação (a chave da página é o que se testa). */
function prepararHooks(): void {
  vi.mocked(useVistoriaEntrada).mockReturnValue({
    isPending: false, isError: false, isFetching: false, refetch: vi.fn(), data: CONTEXTO,
  } as unknown as Consulta);
  vi.mocked(useRegistrarVistoriaEntrada).mockReturnValue({ isPending: false, isError: false, mutateAsync: vi.fn() } as unknown as Registro);
  vi.mocked(useAvariasVistoria).mockReturnValue({ data: [], isPending: false, isError: false, isFetching: false, refetch: vi.fn() } as unknown as Avarias);
  vi.mocked(useAvariasPaginadasVistoria).mockReturnValue({
    data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 }, pagina: 1, tamanhoPagina: 20, aoMudarPagina: vi.fn(), dataUpdatedAt: 1,
    isPending: false, isError: false, isFetching: false, refetch: vi.fn(),
  } as unknown as PaginaAvarias);
  vi.mocked(useVeiculoDaVistoria).mockReturnValue({
    data: { marca: 'Jeep', modelo: 'Renegade', placa: 'BRA2E19' }, isPending: false, isError: false,
  } as unknown as Veiculo);
  vi.mocked(useEnvioAvarias).mockReturnValue(envioVazio());
}

/** Página da locação e botões para trocar de locação sem desmontar a tela (mesma rota, outro identificador). */
function Troca() {
  const irPara = useNavigate();
  return (
    <>
      <button type="button" onClick={() => irPara('/locacoes/43/vistoria')}>Ir para a locação 43</button>
      <button type="button" onClick={() => irPara('/locacoes/42/vistoria')}>Voltar à locação 42</button>
      <VistoriaAvariasPagina />
    </>
  );
}

function campoDescricao(): HTMLInputElement | HTMLTextAreaElement {
  // O rótulo traz o asterisco de obrigatório: o nome acessível é "Descrição *", então a busca é pelo começo.
  const campo = screen.getByLabelText(/^Descrição/);
  if (campo instanceof HTMLInputElement || campo instanceof HTMLTextAreaElement) return campo;
  throw new Error('O campo de descrição não é um input nem um textarea.');
}

describe('VistoriaAvariasPagina em clique: rascunho por locação', () => {
  beforeEach(() => {
    prepararHooks();
  });

  it('o rascunho da avaria da locação 42 não aparece na locação 43, na mesma montagem', async () => {
    renderizarComoFuncionario(<Troca />, {
      cargo: 'ATENDENTE',
      rota: '/locacoes/42/vistoria',
      padraoRota: '/locacoes/:locacaoId/vistoria',
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Adicionar avaria' }));
    await user.type(campoDescricao(), 'Amassado na porta da locação 42');
    expect(campoDescricao().value).toBe('Amassado na porta da locação 42');

    await user.click(screen.getByRole('button', { name: 'Ir para a locação 43' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar avaria' }));

    expect(campoDescricao().value).toBe('');
  });

  it('ao voltar para a locação 42 o rascunho digitado antes também some (a tela não guarda rascunho por locação)', async () => {
    renderizarComoFuncionario(<Troca />, {
      cargo: 'ATENDENTE',
      rota: '/locacoes/42/vistoria',
      padraoRota: '/locacoes/:locacaoId/vistoria',
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Adicionar avaria' }));
    await user.type(campoDescricao(), 'Amassado na porta da locação 42');
    await user.click(screen.getByRole('button', { name: 'Ir para a locação 43' }));
    await user.click(screen.getByRole('button', { name: 'Voltar à locação 42' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar avaria' }));

    expect(campoDescricao().value).toBe('');
  });
});
