// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_FILTRO_SITUACAO, MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import LocacoesPlataformaPagina from './LocacoesPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LOCACOES = '/api/plataforma/alugueis/locacoes';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const VAZIA = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };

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

describe('Locações: filtro de situação manda o valor certo ao servidor', () => {
  it('Atrasadas leva situacao ATRASADA e Em andamento leva EM_ANDAMENTO', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(VAZIA));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<LocacoesPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/locacoes' },
    );
    const user = userEvent.setup();
    const select = await screen.findByLabelText(MENSAGEM_COMPRAS_FILTRO_SITUACAO);

    await user.selectOptions(select, 'ATRASADA');
    await waitFor(() => {
      const pedidos = chamadasDe('GET', CAMINHO_LOCACOES);
      const parametros = pedidos[pedidos.length - 1]?.parametros as Record<string, unknown> | undefined;
      expect(parametros?.situacao).toBe('ATRASADA');
    });

    await user.selectOptions(select, 'EM_ANDAMENTO');
    await waitFor(() => {
      const pedidos = chamadasDe('GET', CAMINHO_LOCACOES);
      const parametros = pedidos[pedidos.length - 1]?.parametros as Record<string, unknown> | undefined;
      expect(parametros?.situacao).toBe('EM_ANDAMENTO');
    });
  });
});
