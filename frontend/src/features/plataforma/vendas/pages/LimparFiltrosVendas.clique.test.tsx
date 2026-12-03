// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import { MENSAGEM_COMPRAS_LIMPAR_FILTROS } from '@/lib/mensagens';
import LayoutVendasPlataforma from './LayoutVendasPlataforma';
import VendasPlataformaPagina from './VendasPlataformaPagina';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS_API = '/api/plataforma/vendas';
const CAMINHO_PROPOSTAS_API = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const PAGINA_VAZIA = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };

function telasVendas() {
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
  definirRota('GET', CAMINHO_VENDAS_API, respondeCom(PAGINA_VAZIA));
  definirRota('GET', CAMINHO_PROPOSTAS_API, respondeCom(PAGINA_VAZIA));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

/** O pedido seguinte não leva filtro nenhum: só a página 1 e o tamanho padrão. */
function semFiltrosNoPedido(parametros: Record<string, unknown> | undefined): void {
  expect(parametros?.idLocadora).toBeUndefined();
  expect(parametros?.estagio).toBeUndefined();
  expect(parametros?.forma).toBeUndefined();
  expect(parametros?.situacao).toBeUndefined();
  expect(parametros?.de).toBeUndefined();
  expect(parametros?.ate).toBeUndefined();
  expect(parametros?.pagina).toBe(1);
}

describe('Limpar filtros nas vendas e nas propostas', () => {
  it('vendas com filtros e página no endereço: o botão tira todos e o pedido seguinte sai sem eles', async () => {
    prepararRespostas();
    const rota = `${CAMINHOS.plataformaVendasSeminovos}?locadora=1&estagio=PENDENTE&forma=A_VISTA&de=2026-11-01&ate=2026-11-30&pagina=2`;
    renderizarComoFuncionario(telasVendas(), { rota });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: MENSAGEM_COMPRAS_LIMPAR_FILTROS }));

    await waitFor(() => {
      const pedidos = chamadasDe('GET', CAMINHO_VENDAS_API);
      semFiltrosNoPedido(pedidos[pedidos.length - 1]?.parametros as Record<string, unknown> | undefined);
    });
  });

  it('propostas com filtros e página no endereço: o botão tira todos e o pedido seguinte sai sem eles', async () => {
    prepararRespostas();
    const rota = `${CAMINHOS.plataformaVendasPropostas}?locadora=1&situacao=RECUSADA&de=2026-11-01&ate=2026-11-30&pagina=3`;
    renderizarComoFuncionario(telasVendas(), { rota });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: MENSAGEM_COMPRAS_LIMPAR_FILTROS }));

    await waitFor(() => {
      const pedidos = chamadasDe('GET', CAMINHO_PROPOSTAS_API);
      semFiltrosNoPedido(pedidos[pedidos.length - 1]?.parametros as Record<string, unknown> | undefined);
    });
  });

  it('sem filtro e sem página no endereço, o botão não aparece', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasVendas(), { rota: CAMINHOS.plataformaVendasSeminovos });
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_VENDAS_API).length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.getByRole('table')).toBeTruthy());
    expect(screen.queryByRole('button', { name: MENSAGEM_COMPRAS_LIMPAR_FILTROS })).toBeNull();
  });
});
