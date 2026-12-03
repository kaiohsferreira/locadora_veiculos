// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA,
  MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA,
  MENSAGEM_COMPRAS_MENU_VENDAS,
} from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { PaginaCompras } from '@/types/plataformaCompras';
import VendasPlataformaPagina from './VendasPlataformaPagina';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS_API = '/api/plataforma/vendas';
const CAMINHO_PROPOSTAS_API = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const VAZIA: PaginaCompras<never> = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };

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

describe('Gavetas de venda e de proposta: erro com título singular', () => {
  it('404 da venda mostra o texto do servidor e não oferece Tentar novamente', async () => {
    definirRota('GET', CAMINHO_VENDAS_API, respondeCom(VAZIA));
    definirRota('GET', `${CAMINHO_VENDAS_API}/7`, falhaCom(404, 'Venda não encontrada.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/seminovos?venda=7' },
    );

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText('Venda não encontrada.')).toBeTruthy();
    expect(within(gaveta).queryByRole('button', { name: /tentar novamente/i })).toBeNull();
  });

  it('404 da proposta mostra o texto do servidor e não oferece Tentar novamente', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS_API, respondeCom(VAZIA));
    definirRota('GET', `${CAMINHO_PROPOSTAS_API}/9`, falhaCom(404, 'Proposta de compra não encontrada.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/propostas?proposta=9' },
    );

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText('Proposta de compra não encontrada.')).toBeTruthy();
    expect(within(gaveta).queryByRole('button', { name: /tentar novamente/i })).toBeNull();
  });

  it('gaveta da venda com erro 500 mostra "Não foi possível carregar a venda." e Tentar novamente', async () => {
    definirRota('GET', CAMINHO_VENDAS_API, respondeCom(VAZIA));
    definirRota('GET', `${CAMINHO_VENDAS_API}/7`, falhaCom(500, 'Falha interna.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/seminovos?venda=7' },
    );

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText(MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA)).toBeTruthy();
    expect(within(gaveta).getByRole('button', { name: /tentar novamente/i })).toBeTruthy();
  });

  it('gaveta da proposta com erro 500 mostra "Não foi possível carregar a proposta." e Tentar novamente', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS_API, respondeCom(VAZIA));
    definirRota('GET', `${CAMINHO_PROPOSTAS_API}/9`, falhaCom(500, 'Falha interna.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/propostas?proposta=9' },
    );

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText(MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA)).toBeTruthy();
    expect(within(gaveta).getByRole('button', { name: /tentar novamente/i })).toBeTruthy();
  });
});
