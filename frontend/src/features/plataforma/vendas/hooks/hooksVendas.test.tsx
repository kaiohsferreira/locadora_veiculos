// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  buscarPropostaPlataforma,
  buscarVendaPlataforma,
  listarPropostasPlataforma,
  listarVendasPlataforma,
} from '@/api/plataformaCompras';
import { TEMPO_ATUAL_LISTAGEM_MS } from '@/features/plataforma/compartilhado/tempoAtualListagem';
import { useVendasPlataforma, opcoesDetalheVenda, useVendaPlataforma, CHAVE_VENDAS_PLATAFORMA, CHAVE_VENDA_PLATAFORMA } from './useVendasPlataforma';
import { usePropostasPlataforma, opcoesDetalheProposta, usePropostaPlataforma, CHAVE_PROPOSTAS_PLATAFORMA } from './usePropostasPlataforma';

vi.mock('@/api/plataformaCompras', () => ({
  buscarVendaPlataforma: vi.fn(() => new Promise(() => undefined)),
  buscarPropostaPlataforma: vi.fn(() => new Promise(() => undefined)),
  listarVendasPlataforma: vi.fn(() => new Promise(() => undefined)),
  listarPropostasPlataforma: vi.fn(() => new Promise(() => undefined)),
}));

function criarEnvoltorio() {
  const cliente = new QueryClient();
  const envoltorio = ({ children }: { children: ReactNode }) => <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
  return { cliente, envoltorio };
}

/** Opções de cada consulta: sem nova tentativa, sem busca ao voltar à janela, tempo atual curto. */
function conferirOpcoes(opcoes: { retry?: unknown; refetchOnWindowFocus?: unknown; staleTime?: unknown }) {
  expect(opcoes.retry).toBe(false);
  expect(opcoes.refetchOnWindowFocus).toBe(false);
  expect(opcoes.staleTime).toBe(TEMPO_ATUAL_LISTAGEM_MS);
}

describe('hooks de vendas e propostas: opções das consultas', () => {
  it('o tempo atual é 30 s, o mesmo da área de aluguéis', () => {
    expect(TEMPO_ATUAL_LISTAGEM_MS).toBe(30_000);
  });

  it('o detalhe da venda e o da proposta: sem nova tentativa, sem busca ao voltar à janela, tempo atual', () => {
    conferirOpcoes(opcoesDetalheVenda(5));
    conferirOpcoes(opcoesDetalheProposta(8));
  });

  it('as chaves são distintas e o detalhe inclui o id', () => {
    expect(opcoesDetalheVenda(5).queryKey).toEqual([CHAVE_VENDA_PLATAFORMA, 5]);
    expect(opcoesDetalheProposta(8).queryKey[1]).toBe(8);
    expect(CHAVE_VENDAS_PLATAFORMA).not.toBe(CHAVE_PROPOSTAS_PLATAFORMA);
  });
});

describe('hooks de vendas e propostas: consultas no QueryClient', () => {
  beforeEach(() => {
    vi.mocked(buscarVendaPlataforma).mockClear();
    vi.mocked(buscarPropostaPlataforma).mockClear();
    vi.mocked(listarVendasPlataforma).mockClear();
    vi.mocked(listarPropostasPlataforma).mockClear();
  });

  it('o detalhe sem id (gaveta fechada) não consulta a API', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    renderHook(() => useVendaPlataforma(null), { wrapper: envoltorio });
    renderHook(() => usePropostaPlataforma(null), { wrapper: envoltorio });
    await Promise.resolve();
    expect(buscarVendaPlataforma).not.toHaveBeenCalled();
    expect(buscarPropostaPlataforma).not.toHaveBeenCalled();
    cliente.clear();
  });

  it('o detalhe com id consulta a API uma vez com esse id', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    renderHook(() => useVendaPlataforma(5), { wrapper: envoltorio });
    await waitFor(() => expect(buscarVendaPlataforma).toHaveBeenCalledTimes(1));
    expect(buscarVendaPlataforma).toHaveBeenCalledWith(5);
    cliente.clear();
  });

  it('a lista de vendas muda de chave quando o filtro muda', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    const { rerender } = renderHook(({ filtro }) => useVendasPlataforma(filtro), {
      wrapper: envoltorio,
      initialProps: { filtro: { pagina: 1, tamanhoPagina: 20 } },
    });
    await waitFor(() => expect(listarVendasPlataforma).toHaveBeenCalledTimes(1));
    rerender({ filtro: { pagina: 2, tamanhoPagina: 20 } });
    await waitFor(() => expect(listarVendasPlataforma).toHaveBeenCalledTimes(2));
    const chaves = cliente.getQueryCache().findAll().map((consulta) => consulta.queryKey);
    expect(chaves).toEqual([
      [CHAVE_VENDAS_PLATAFORMA, { pagina: 1, tamanhoPagina: 20 }],
      [CHAVE_VENDAS_PLATAFORMA, { pagina: 2, tamanhoPagina: 20 }],
    ]);
    cliente.clear();
  });

  it('a lista de propostas tem as opções da área (sem nova tentativa, sem busca ao voltar, tempo atual) e a página anterior como placeholder', async () => {
    const { cliente, envoltorio } = criarEnvoltorio();
    renderHook(() => usePropostasPlataforma({ pagina: 1, tamanhoPagina: 20 }), { wrapper: envoltorio });
    await waitFor(() => expect(listarPropostasPlataforma).toHaveBeenCalledTimes(1));
    const consulta = cliente.getQueryCache().findAll()[0];
    conferirOpcoes(consulta.options);
    expect('placeholderData' in consulta.options).toBe(true);
    cliente.clear();
  });
});
