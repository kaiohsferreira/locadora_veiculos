// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import type { FiltroVendas } from '@/types/plataformaCompras';
import { CHAVE_VENDAS_PLATAFORMA, useVendasPlataforma } from './useVendasPlataforma';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS = '/api/plataforma/vendas';

const BASE: FiltroVendas = { pagina: 1, tamanhoPagina: 20 };

function clienteComEnvoltorio() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const envoltorio = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
  return { cliente, envoltorio };
}

describe('useVendasPlataforma: a chave da consulta muda a cada filtro', () => {
  it.each([
    ['idLocadora', { idLocadora: 3 }],
    ['estagio', { estagio: 'PENDENTE' }],
    ['forma', { forma: 'A_VISTA' }],
    ['de', { de: '2026-11-01' }],
    ['ate', { ate: '2026-11-30' }],
  ] as const)('trocar só %s cria uma consulta nova com esse valor na chave', (_nome, mudanca) => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null }));
    const { cliente, envoltorio } = clienteComEnvoltorio();
    const { rerender } = renderHook(({ filtro }: { filtro: FiltroVendas }) => useVendasPlataforma(filtro), {
      wrapper: envoltorio,
      initialProps: { filtro: BASE },
    });
    const antes = cliente.getQueryCache().findAll({ queryKey: [CHAVE_VENDAS_PLATAFORMA] }).length;

    rerender({ filtro: { ...BASE, ...mudanca } });

    const chaves = cliente.getQueryCache().findAll({ queryKey: [CHAVE_VENDAS_PLATAFORMA] }).map((consulta) => consulta.queryKey);
    expect(chaves.length).toBe(antes + 1);
    expect(chaves).toContainEqual([CHAVE_VENDAS_PLATAFORMA, { ...BASE, ...mudanca }]);
  });

  it('sem período o filtro não leva de nem ate na chave', () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null }));
    const { cliente, envoltorio } = clienteComEnvoltorio();
    renderHook(() => useVendasPlataforma(BASE), { wrapper: envoltorio });

    const chave = cliente.getQueryCache().findAll({ queryKey: [CHAVE_VENDAS_PLATAFORMA] })[0]?.queryKey as unknown[];
    const filtro = chave[1] as Record<string, unknown>;
    expect(filtro).not.toHaveProperty('de');
    expect(filtro).not.toHaveProperty('ate');
  });
});
