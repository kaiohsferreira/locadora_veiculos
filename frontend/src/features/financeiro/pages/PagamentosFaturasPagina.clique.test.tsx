// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  useBuscarUnicaPendencia,
  useGerarPixPagamentoCliente,
  useMeusPagamentos,
  useResumoMeusPagamentos,
} from '@/features/financeiro/hooks/usePagamentosCliente';
import type { MeuPagamento, ResumoMeusPagamentos } from '@/types/pagamentos';
import PagamentosFaturasPagina from './PagamentosFaturasPagina';

// Nenhum teste chama a API: as consultas e as mutações viram dublês.
vi.mock('@/features/financeiro/hooks/usePagamentosCliente', () => ({
  useMeusPagamentos: vi.fn(),
  useResumoMeusPagamentos: vi.fn(),
  useBuscarUnicaPendencia: vi.fn(),
  useGerarPixPagamentoCliente: vi.fn(),
  CHAVE_PAGAMENTOS_CLIENTE: 'pagamentos-cliente',
}));

const PENDENTE: MeuPagamento = {
  idPagamento: 77,
  tipo: 'COBRANCA_EXTRA',
  valor: 395.6,
  valorStr: 'R$ 395,60',
  dataVencimento: '2026-11-22',
  dataVencimentoStr: '22/11/2026',
  dataPagamentoStr: null,
  diasParaVencer: 4,
  situacao: 'PENDENTE',
  forma: null,
  idLocacao: 123,
  idVenda: null,
  veiculoDescricao: 'Jeep Renegade Longitude',
};

const RESUMO: ResumoMeusPagamentos = {
  anoExercicio: 2026,
  totalLiquidadoAno: 4763.85,
  totalLiquidadoAnoStr: 'R$ 4.763,85',
  quantidadeQuitadasAno: 4,
  totalPendente: 395.6,
  totalPendenteStr: 'R$ 395,60',
  quantidadePendentes: 1,
  quantidadeAbaPendentes: 1,
  quantidadeAbaPagos: 4,
};

type ConsultaLista = ReturnType<typeof useMeusPagamentos>;
type ConsultaResumo = ReturnType<typeof useResumoMeusPagamentos>;

function consultaLista(): ConsultaLista {
  return {
    data: { itens: [PENDENTE], total: 1, pagina: 1, tamanhoPagina: 10 },
    error: null,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  } as unknown as ConsultaLista;
}

function consultaResumo(): ConsultaResumo {
  return {
    data: RESUMO,
    error: null,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  } as unknown as ConsultaResumo;
}

const geracao = vi.fn();

function montar() {
  return render(
    <MemoryRouter initialEntries={['/meus-pagamentos']}>
      <PagamentosFaturasPagina />
    </MemoryRouter>,
  );
}

beforeAll(() => {
  // jsdom não implementa <dialog>.showModal: o teste usa a versão mínima (abre pelo atributo open).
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
});

beforeEach(() => {
  geracao.mockReset();
  vi.mocked(useMeusPagamentos).mockReturnValue(consultaLista());
  vi.mocked(useResumoMeusPagamentos).mockReturnValue(consultaResumo());
  vi.mocked(useBuscarUnicaPendencia).mockReturnValue(vi.fn());
  vi.mocked(useGerarPixPagamentoCliente).mockReturnValue({
    mutate: geracao,
    data: undefined,
    error: null,
    isError: false,
    isPending: true,
    submittedAt: 1,
  } as unknown as ReturnType<typeof useGerarPixPagamentoCliente>);
});

afterEach(() => {
  cleanup();
});

describe('PagamentosFaturasPagina: pagar pela linha (clique)', () => {
  it('"Pagar agora" abre a gaveta de PIX da cobrança e pede o PIX ao servidor para ela', async () => {
    const usuario = userEvent.setup();
    montar();

    await usuario.click(screen.getByRole('button', { name: 'Pagar agora' }));

    expect(await screen.findByText('Pagamento seguro AutoVia')).toBeTruthy();
    expect(geracao).toHaveBeenCalledTimes(1);
    expect(geracao).toHaveBeenCalledWith(PENDENTE.idPagamento);
  });
});

describe('PagamentosFaturasPagina: trocar o período (clique)', () => {
  it('escolher outro período refaz a consulta da lista e do resumo com o período novo', async () => {
    montar();

    fireEvent.change(screen.getByLabelText('Período das cobranças'), { target: { value: 'TUDO' } });

    await waitFor(() => {
      const ultimaLista = vi.mocked(useMeusPagamentos).mock.calls.at(-1)?.[0];
      expect(ultimaLista?.periodo).toBe('TUDO');
    });
    const ultimoResumo = vi.mocked(useResumoMeusPagamentos).mock.calls.at(-1)?.[0];
    expect(ultimoResumo).toBe('TUDO');
  });
});
