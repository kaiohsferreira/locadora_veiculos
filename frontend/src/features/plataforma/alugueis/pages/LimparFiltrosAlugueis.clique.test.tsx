// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import { MENSAGEM_COMPRAS_LIMPAR_FILTROS, MENSAGEM_COMPRAS_VAZIO_LOCACOES_COM_FILTRO } from '@/lib/mensagens';
import LayoutAlugueisPlataforma from './LayoutAlugueisPlataforma';
import LocacoesPlataformaPagina from './LocacoesPlataformaPagina';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS_API = '/api/plataforma/alugueis/reservas';
const CAMINHO_LOCACOES_API = '/api/plataforma/alugueis/locacoes';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const PAGINA_VAZIA = { itens: [], total: 0, pagina: 2, tamanhoPagina: 20, limiteAtingido: false, de: '2026-11-01', ate: '2026-11-30' };

function telas() {
  return (
    <Routes>
      <Route element={<LayoutAlugueisPlataforma />}>
        <Route path={CAMINHOS.plataformaAlugueisReservas} element={<ReservasPlataformaPagina />} />
        <Route path={CAMINHOS.plataformaAlugueisLocacoes} element={<LocacoesPlataformaPagina />} />
      </Route>
    </Routes>
  );
}

function prepararRespostas(): void {
  definirRota('GET', CAMINHO_RESERVAS_API, respondeCom(PAGINA_VAZIA));
  definirRota('GET', CAMINHO_LOCACOES_API, respondeCom(PAGINA_VAZIA));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

/** O pedido seguinte não leva filtro nenhum: só a página 1 e o tamanho padrão. */
function semFiltrosNoPedido(parametros: Record<string, unknown> | undefined): void {
  expect(parametros?.idLocadora).toBeUndefined();
  expect(parametros?.situacao).toBeUndefined();
  expect(parametros?.de).toBeUndefined();
  expect(parametros?.ate).toBeUndefined();
  expect(parametros?.pagina).toBe(1);
}

describe('Limpar filtros nas reservas e nas locações', () => {
  it('reservas com filtros e página no endereço: o botão tira todos e o pedido seguinte sai sem eles', async () => {
    prepararRespostas();
    const rota = `${CAMINHOS.plataformaAlugueisReservas}?locadora=1&situacao=ATIVA&de=2026-11-01&ate=2026-11-30&pagina=2`;
    renderizarComoFuncionario(telas(), { rota });
    const user = userEvent.setup();
    await screen.findByText(/Nenhuma reserva encontrada/);

    await user.click(screen.getByRole('button', { name: MENSAGEM_COMPRAS_LIMPAR_FILTROS }));
    await waitFor(() => {
      const pedidos = chamadasDe('GET', CAMINHO_RESERVAS_API);
      semFiltrosNoPedido(pedidos[pedidos.length - 1]?.parametros as Record<string, unknown> | undefined);
    });
    // O botão some com os filtros: o foco vai ao título, e não cai no corpo da página.
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });

  it('locações com filtros e página no endereço: o botão tira todos e o pedido seguinte sai sem eles', async () => {
    prepararRespostas();
    const rota = `${CAMINHOS.plataformaAlugueisLocacoes}?locadora=1&situacao=ATRASADA&de=2026-11-01&ate=2026-11-30&pagina=3`;
    renderizarComoFuncionario(telas(), { rota });
    const user = userEvent.setup();
    await screen.findByText(MENSAGEM_COMPRAS_VAZIO_LOCACOES_COM_FILTRO);

    await user.click(screen.getByRole('button', { name: MENSAGEM_COMPRAS_LIMPAR_FILTROS }));
    await waitFor(() => {
      const pedidos = chamadasDe('GET', CAMINHO_LOCACOES_API);
      semFiltrosNoPedido(pedidos[pedidos.length - 1]?.parametros as Record<string, unknown> | undefined);
    });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });

  it('sem filtro e sem página no endereço, o botão não aparece', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telas(), { rota: CAMINHOS.plataformaAlugueisLocacoes });
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_LOCACOES_API).length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.getByRole('table')).toBeTruthy());
    expect(screen.queryByRole('button', { name: MENSAGEM_COMPRAS_LIMPAR_FILTROS })).toBeNull();
  });
});
