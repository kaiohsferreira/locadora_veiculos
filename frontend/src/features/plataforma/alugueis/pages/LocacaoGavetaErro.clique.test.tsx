// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO, MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { PaginaCompras } from '@/types/plataformaCompras';
import LocacoesPlataformaPagina from './LocacoesPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LOCACOES_API = '/api/plataforma/alugueis/locacoes';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const VAZIA: PaginaCompras<never> = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };

/** Casca com o título (h1) e o Outlet, como na rota real. */
function Casca() {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={refTitulo} tabIndex={-1}>
        {MENSAGEM_COMPRAS_MENU_ALUGUEIS}
      </h1>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

describe('Gaveta da locação: erro com título singular', () => {
  it('404 da locação mostra o texto do servidor e não oferece Tentar novamente', async () => {
    definirRota('GET', CAMINHO_LOCACOES_API, respondeCom(VAZIA));
    definirRota('GET', `${CAMINHO_LOCACOES_API}/7`, falhaCom(404, 'A locação informada não foi encontrada.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<LocacoesPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/locacoes?locacao=7' },
    );

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText('A locação informada não foi encontrada.')).toBeTruthy();
    expect(within(gaveta).queryByRole('button', { name: /tentar novamente/i })).toBeNull();
  });

  it('gaveta da locação com erro 500 mostra "Não foi possível carregar a locação." e Tentar novamente', async () => {
    definirRota('GET', CAMINHO_LOCACOES_API, respondeCom(VAZIA));
    definirRota('GET', `${CAMINHO_LOCACOES_API}/7`, falhaCom(500, 'Falha interna.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<LocacoesPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/locacoes?locacao=7' },
    );

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText(MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO)).toBeTruthy();
    expect(within(gaveta).getByRole('button', { name: /tentar novamente/i })).toBeTruthy();
  });
});
