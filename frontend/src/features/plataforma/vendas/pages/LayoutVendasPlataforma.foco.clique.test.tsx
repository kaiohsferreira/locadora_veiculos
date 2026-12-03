// @vitest-environment jsdom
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

/** As duas rotas filhas do layout de vendas, como em rotas.tsx (o mesmo layout, páginas reais). */
function telasDeVendas() {
  return (
    <Routes>
      <Route element={<LayoutVendasPlataforma />}>
        <Route path={CAMINHOS.plataformaVendasSeminovos} element={<VendasPlataformaPagina />} />
        <Route path={CAMINHOS.plataformaVendasPropostas} element={<PropostasPlataformaPagina />} />
      </Route>
    </Routes>
  );
}

function prepararRespostas(): void {
  const vazia = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: '2026-11-01', ate: '2026-12-01' };
  definirRota('GET', CAMINHO_VENDAS_API, respondeCom(vazia));
  definirRota('GET', CAMINHO_PROPOSTAS_API, respondeCom(vazia));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

describe('abas de vendas: o foco fica no link da aba escolhida (layout real)', () => {
  it('mouse: clicar em Propostas deixa o foco no link da aba depois que a página nova aparece', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeVendas(), { rota: CAMINHOS.plataformaVendasSeminovos });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_VENDAS);
    const user = userEvent.setup();
    const abaPropostas = screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_PROPOSTAS });

    await user.click(abaPropostas);
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_PROPOSTAS);
    expect(document.activeElement).toBe(abaPropostas);
  });

  it('teclado: foco na aba Vendas e Enter troca de página, e o foco continua na aba', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeVendas(), { rota: CAMINHOS.plataformaVendasPropostas });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_PROPOSTAS);
    const user = userEvent.setup();
    const abaVendas = screen.getByRole('link', { name: MENSAGEM_COMPRAS_ABA_VENDAS });

    abaVendas.focus();
    await user.keyboard('{Enter}');
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_VENDAS);
    expect(document.activeElement).toBe(abaVendas);
  });

  it('entrada pelo endereço da aba: o foco vai ao título (h1)', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeVendas(), { rota: CAMINHOS.plataformaVendasPropostas });
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_PROPOSTAS);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });
});
