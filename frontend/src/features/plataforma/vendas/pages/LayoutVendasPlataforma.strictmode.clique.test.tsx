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
  MENSAGEM_COMPRAS_ABA_PROPOSTAS,
  MENSAGEM_COMPRAS_ABA_VENDAS,
  MENSAGEM_COMPRAS_VAZIO_PROPOSTAS,
  MENSAGEM_COMPRAS_VAZIO_VENDAS,
} from '@/lib/mensagens';
import LayoutVendasPlataforma from './LayoutVendasPlataforma';
import VendasPlataformaPagina from './VendasPlataformaPagina';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS_API = '/api/plataforma/vendas';
const CAMINHO_PROPOSTAS_API = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

/** As duas rotas filhas do layout de vendas, como em rotas.tsx, dentro do modo estrito do React (desenvolvimento). */
function telasDeVendasEmModoEstrito() {
  return (
    <StrictMode>
      <Routes>
        <Route element={<LayoutVendasPlataforma />}>
          <Route path={CAMINHOS.plataformaVendasSeminovos} element={<VendasPlataformaPagina />} />
          <Route path={CAMINHOS.plataformaVendasPropostas} element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>
    </StrictMode>
  );
}

function prepararRespostas(): void {
  const vazia = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: '2026-11-01', ate: '2026-12-01' };
  definirRota('GET', CAMINHO_VENDAS_API, respondeCom(vazia));
  definirRota('GET', CAMINHO_PROPOSTAS_API, respondeCom(vazia));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

describe('abas de vendas em modo estrito: o foco segue a aba escolhida', () => {
  it('mouse: clicar em Propostas deixa o foco no link da aba (o efeito de montagem roda duas vezes)', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeVendasEmModoEstrito(), { rota: CAMINHOS.plataformaVendasSeminovos });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_VENDAS);
    const user = userEvent.setup();
    const abaPropostas = screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_PROPOSTAS });

    await user.click(abaPropostas);
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_PROPOSTAS);
    expect(document.activeElement).toBe(abaPropostas);
  });

  it('teclado: Enter na aba Vendas volta o foco para o link dela', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeVendasEmModoEstrito(), { rota: CAMINHOS.plataformaVendasPropostas });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_PROPOSTAS);
    const user = userEvent.setup();
    const abaVendas = screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_VENDAS });

    abaVendas.focus();
    await user.keyboard('{Enter}');
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_VENDAS);
    expect(document.activeElement).toBe(abaVendas);
  });

  it('entrada direta pelo endereço da aba: o foco vai ao título (h1)', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeVendasEmModoEstrito(), { rota: CAMINHOS.plataformaVendasPropostas });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_PROPOSTAS);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });
});
