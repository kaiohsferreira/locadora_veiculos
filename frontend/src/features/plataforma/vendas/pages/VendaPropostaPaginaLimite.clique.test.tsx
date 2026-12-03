// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';
import VendasPlataformaPagina from './VendasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS = '/api/plataforma/vendas';
const CAMINHO_PROPOSTAS = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

/** Casca com o título (h1) e o Outlet, como na rota real. */
function Casca() {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={refTitulo} tabIndex={-1}>
        {MENSAGEM_COMPRAS_MENU_VENDAS}
      </h1>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

/** Lê o endereço atual a cada renderização (a sonda não muda a tela). */
function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

function renderizarLista(
  elemento: 'vendas' | 'propostas',
  total: number,
  rota: string,
): { buscaUrl: () => string } {
  const caminho = elemento === 'vendas' ? CAMINHO_VENDAS : CAMINHO_PROPOSTAS;
  definirRota('GET', caminho, respondeCom({ itens: [], total, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null }));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
  const sonda = { busca: '' };
  renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={elemento === 'vendas' ? <VendasPlataformaPagina /> : <PropostasPlataformaPagina />} />
        </Route>
      </Routes>
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    { rota },
  );
  return { buscaUrl: () => sonda.busca };
}

describe('Vendas e propostas: página além do total e número inválido no endereço', () => {
  it('vendas: ?pagina=5 com total 30 vai para a última página (2) sem deixar o 5 no endereço', async () => {
    const tela = renderizarLista('vendas', 30, '/back-office/plataforma/vendas/seminovos?pagina=5');

    await waitFor(() => expect(tela.buscaUrl()).toContain('pagina=2'));
    expect(tela.buscaUrl()).not.toContain('pagina=5');
  });

  it('propostas: ?pagina=5 com total 30 vai para a última página (2) sem deixar o 5 no endereço', async () => {
    const tela = renderizarLista('propostas', 30, '/back-office/plataforma/vendas/propostas?pagina=5');

    await waitFor(() => expect(tela.buscaUrl()).toContain('pagina=2'));
    expect(tela.buscaUrl()).not.toContain('pagina=5');
  });

  it('vendas: ?pagina=abc sai do endereço', async () => {
    const tela = renderizarLista('vendas', 30, '/back-office/plataforma/vendas/seminovos?pagina=abc');

    await waitFor(() => expect(tela.buscaUrl()).not.toContain('pagina=abc'));
  });
});
