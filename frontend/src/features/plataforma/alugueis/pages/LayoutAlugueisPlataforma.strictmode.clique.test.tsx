// @vitest-environment jsdom
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import {
  MENSAGEM_COMPRAS_ABA_LOCACOES,
  MENSAGEM_COMPRAS_ABA_RESERVAS,
  MENSAGEM_COMPRAS_VAZIO_LOCACOES,
  MENSAGEM_COMPRAS_VAZIO_RESERVAS,
} from '@/lib/mensagens';
import LayoutAlugueisPlataforma from './LayoutAlugueisPlataforma';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';
import LocacoesPlataformaPagina from './LocacoesPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS_API = '/api/plataforma/alugueis/reservas';
const CAMINHO_LOCACOES_API = '/api/plataforma/alugueis/locacoes';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

/** As duas rotas filhas do layout de aluguéis, como em rotas.tsx, dentro do modo estrito do React (desenvolvimento). */
function telasDeAlugueisEmModoEstrito() {
  return (
    <StrictMode>
      <Routes>
        <Route element={<LayoutAlugueisPlataforma />}>
          <Route path={CAMINHOS.plataformaAlugueisReservas} element={<ReservasPlataformaPagina />} />
          <Route path={CAMINHOS.plataformaAlugueisLocacoes} element={<LocacoesPlataformaPagina />} />
        </Route>
      </Routes>
    </StrictMode>
  );
}

function prepararRespostas(): void {
  const vazia = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
  definirRota('GET', CAMINHO_RESERVAS_API, respondeCom(vazia));
  definirRota('GET', CAMINHO_LOCACOES_API, respondeCom(vazia));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

describe('abas de aluguéis em modo estrito: o foco segue a aba escolhida', () => {
  it('mouse: clicar em Locações deixa o foco no link da aba (o efeito de montagem roda duas vezes)', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeAlugueisEmModoEstrito(), { rota: CAMINHOS.plataformaAlugueisReservas });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_RESERVAS);
    const user = userEvent.setup();
    const abaLocacoes = screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_LOCACOES });

    await user.click(abaLocacoes);
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_LOCACOES);
    expect(document.activeElement).toBe(abaLocacoes);
  });

  it('teclado: Enter na aba Reservas volta o foco para o link dela', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeAlugueisEmModoEstrito(), { rota: CAMINHOS.plataformaAlugueisLocacoes });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_LOCACOES);
    const user = userEvent.setup();
    const abaReservas = screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_RESERVAS });

    abaReservas.focus();
    await user.keyboard('{Enter}');
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_RESERVAS);
    expect(document.activeElement).toBe(abaReservas);
  });

  it('entrada direta pelo endereço da aba: o foco vai ao título (h1)', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeAlugueisEmModoEstrito(), { rota: CAMINHOS.plataformaAlugueisLocacoes });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_LOCACOES);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });
});
