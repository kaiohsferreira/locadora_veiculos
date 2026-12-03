// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import { MENSAGEM_COMPRAS_LIMPAR_FILTROS, MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import { PARAMETRO_ATE, PARAMETRO_DE } from '@/features/plataforma/compartilhado/parametrosListagem';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import { PARAMETRO_ESTAGIO } from '@/features/plataforma/vendas/listagem/parametros';
import VendasPlataformaPagina from './VendasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS_API = '/api/plataforma/vendas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const ROTA_COM_FILTROS = `${CAMINHOS.plataformaVendasSeminovos}?de=2026-11-01&ate=2026-12-01&${PARAMETRO_ESTAGIO}=PENDENTE`;

/** Casca com o título (h1) e o Outlet com o contexto das abas, como o layout real entrega. */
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

function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

async function esperarRespostas(): Promise<void> {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

describe('Vendas: Limpar filtros leva o foco ao título (h1)', () => {
  it('com filtros no endereço, Limpar filtros some com o botão, tira os filtros e deixa o foco no h1', async () => {
    definirRota(
      'GET',
      CAMINHO_VENDAS_API,
      respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: '2026-11-01', ate: '2026-12-01' }),
    );
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    const sonda = { busca: '' };
    renderizarComoFuncionario(
      <>
        <Routes>
          <Route element={<Casca />}>
            <Route path="*" element={<VendasPlataformaPagina />} />
          </Route>
        </Routes>
        <Localizacao
          aoMudar={(busca) => {
            sonda.busca = busca;
          }}
        />
      </>,
      { rota: ROTA_COM_FILTROS },
    );
    const user = userEvent.setup();

    const botao = await screen.findByRole('button', { name: MENSAGEM_COMPRAS_LIMPAR_FILTROS });
    await user.click(botao);
    await esperarRespostas();

    await waitFor(() => expect(screen.queryByRole('button', { name: MENSAGEM_COMPRAS_LIMPAR_FILTROS })).toBeNull());
    const endereco = new URLSearchParams(sonda.busca);
    expect(endereco.has(PARAMETRO_ESTAGIO)).toBe(false);
    expect(endereco.has(PARAMETRO_DE)).toBe(false);
    expect(endereco.has(PARAMETRO_ATE)).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });
});
