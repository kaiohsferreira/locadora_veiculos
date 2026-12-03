// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { buscarLocacaoPlataforma, buscarReservaPlataforma, listarLocacoesPlataforma, listarReservasPlataforma } from '@/api/plataformaCompras';
import { useLocacaoPlataforma, opcoesDetalheLocacao } from './useLocacaoPlataforma';
import { useLocacoesPlataforma, CHAVE_LOCACOES_PLATAFORMA } from './useLocacoesPlataforma';
import { useReservaPlataforma, opcoesDetalheReserva } from './useReservaPlataforma';
import { useReservasPlataforma, CHAVE_RESERVAS_PLATAFORMA } from './useReservasPlataforma';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';

vi.mock('@/api/plataformaCompras', () => ({
  buscarReservaPlataforma: vi.fn(() => new Promise(() => undefined)),
  buscarLocacaoPlataforma: vi.fn(() => new Promise(() => undefined)),
  listarReservasPlataforma: vi.fn(() => new Promise(() => undefined)),
  listarLocacoesPlataforma: vi.fn(() => new Promise(() => undefined)),
}));

function criarEnvoltorio() {
  const cliente = new QueryClient();
  const envoltorio = ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
  return { cliente, envoltorio };
}

/** Opções de cada consulta da lista/detalhe: sem nova tentativa, sem busca ao voltar à janela, tempo atual curto. */
function conferirOpcoes(opcoes: { retry?: unknown; refetchOnWindowFocus?: unknown; staleTime?: unknown }) {
  expect(opcoes.retry).toBe(false);
  expect(opcoes.refetchOnWindowFocus).toBe(false);
  expect(opcoes.staleTime).toBe(TEMPO_ATUAL_LISTAGEM_MS);
}

describe('hooks de aluguéis: opções das consultas', () => {
  it('o tempo atual é curto (30 s), não zero e não longo', () => {
    expect(TEMPO_ATUAL_LISTAGEM_MS).toBe(30_000);
  });

  it('o detalhe da reserva e o da locação: sem nova tentativa, sem busca ao voltar à janela, tempo atual', () => {
    conferirOpcoes(opcoesDetalheReserva(7));
    conferirOpcoes(opcoesDetalheLocacao(12));
  });

  it('as chaves de cada família são distintas e as do detalhe incluem o id', () => {
    expect(opcoesDetalheReserva(7).queryKey).toEqual(['plataformaAlugueisReserva', 7]);
    expect(opcoesDetalheLocacao(12).queryKey).toEqual(['plataformaAlugueisLocacao', 12]);
    expect(CHAVE_RESERVAS_PLATAFORMA).not.toBe(CHAVE_LOCACOES_PLATAFORMA);
  });
});

describe('hooks de aluguéis: consultas no QueryClient', () => {
  beforeEach(() => {
    vi.mocked(buscarReservaPlataforma).mockClear();
    vi.mocked(buscarLocacaoPlataforma).mockClear();
    vi.mocked(listarReservasPlataforma).mockClear();
    vi.mocked(listarLocacoesPlataforma).mockClear();
  });

  it('o detalhe sem id (gaveta fechada) não consulta a API', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    renderHook(() => useReservaPlataforma(null), { wrapper: envoltorio });
    renderHook(() => useLocacaoPlataforma(null), { wrapper: envoltorio });
    await Promise.resolve();
    expect(buscarReservaPlataforma).not.toHaveBeenCalled();
    expect(buscarLocacaoPlataforma).not.toHaveBeenCalled();
    cliente.clear();
  });

  it('o detalhe com id consulta a API uma vez com esse id', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    renderHook(() => useReservaPlataforma(7), { wrapper: envoltorio });
    await waitFor(() => expect(buscarReservaPlataforma).toHaveBeenCalledTimes(1));
    expect(buscarReservaPlataforma).toHaveBeenCalledWith(7);
    cliente.clear();
  });

  it('a lista de reservas muda de chave quando o filtro muda (cada filtro tem a sua consulta)', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    const { rerender } = renderHook(({ filtro }) => useReservasPlataforma(filtro), {
      wrapper: envoltorio,
      initialProps: { filtro: { pagina: 1, tamanhoPagina: 20 } },
    });
    await waitFor(() => expect(listarReservasPlataforma).toHaveBeenCalledTimes(1));
    rerender({ filtro: { pagina: 2, tamanhoPagina: 20 } });
    await waitFor(() => expect(listarReservasPlataforma).toHaveBeenCalledTimes(2));
    const chaves = cliente.getQueryCache().findAll().map((consulta) => consulta.queryKey);
    expect(chaves).toEqual([
      [CHAVE_RESERVAS_PLATAFORMA, { pagina: 1, tamanhoPagina: 20 }],
      [CHAVE_RESERVAS_PLATAFORMA, { pagina: 2, tamanhoPagina: 20 }],
    ]);
    cliente.clear();
  });

  it('a lista de locações tem as mesmas opções (sem nova tentativa, sem busca ao voltar à janela, tempo atual)', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    renderHook(() => useLocacoesPlataforma({ pagina: 1, tamanhoPagina: 20 }), { wrapper: envoltorio });
    await waitFor(() => expect(listarLocacoesPlataforma).toHaveBeenCalledTimes(1));
    const consulta = cliente.getQueryCache().findAll()[0];
    conferirOpcoes(consulta.options);
    cliente.clear();
  });

  it('a lista de reservas tem as mesmas opções (com a página anterior como placeholder)', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    renderHook(() => useReservasPlataforma({ pagina: 1, tamanhoPagina: 20 }), { wrapper: envoltorio });
    await waitFor(() => expect(listarReservasPlataforma).toHaveBeenCalledTimes(1));
    const consulta = cliente.getQueryCache().findAll()[0];
    conferirOpcoes(consulta.options);
    expect('placeholderData' in consulta.options).toBe(true);
    cliente.clear();
  });
});
