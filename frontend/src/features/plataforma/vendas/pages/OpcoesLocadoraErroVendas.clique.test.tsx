// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_LOCADORAS_ERRO_LISTA, MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaProposta, LinhaVenda, PaginaCompras } from '@/types/plataformaCompras';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';
import VendasPlataformaPagina from './VendasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS = '/api/plataforma/vendas';
const CAMINHO_PROPOSTAS = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const BASE_LOCADORA = {
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
};

const VENDA: LinhaVenda = {
  ...BASE_LOCADORA,
  idVenda: 5,
  anoModelo: 2024,
  dataVenda: '2026-11-03',
  formaPagamento: 'A_VISTA',
  statusDocumentacao: 'PENDENTE',
  valorVenda: 61500,
};

const PROPOSTA: LinhaProposta = {
  ...BASE_LOCADORA,
  idPropostaCompra: 5,
  anoModelo: 2024,
  dataProposta: '2026-11-03T14:30:00',
  situacao: 'ENVIADA',
  valorVenda: 61500,
  valorEntrada: 10000,
  numeroParcelas: 48,
  valorParcela: 890,
};

const PAGINA_VENDAS: PaginaCompras<LinhaVenda> = {
  itens: [VENDA],
  total: 1,
  pagina: 1,
  tamanhoPagina: 20,
  limiteAtingido: false,
  de: null,
  ate: null,
};

const PAGINA_PROPOSTAS: PaginaCompras<LinhaProposta> = {
  itens: [PROPOSTA],
  total: 1,
  pagina: 1,
  tamanhoPagina: 20,
  limiteAtingido: false,
  de: null,
  ate: null,
};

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

describe('Filtro de locadora com erro nas listas de vendas', () => {
  it('vendas: a falha das opções aparece junto ao filtro e a lista continua na tela', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(PAGINA_VENDAS));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, falhaCom(500, 'Falha interna.'));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/seminovos' },
    );

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_LOCADORAS_ERRO_LISTA)).toBeTruthy();
    expect(await screen.findByText('Atlas Locadora')).toBeTruthy();
  });

  it('propostas: a falha das opções aparece junto ao filtro e a lista continua na tela', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(PAGINA_PROPOSTAS));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, falhaCom(500, 'Falha interna.'));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/propostas' },
    );

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_LOCADORAS_ERRO_LISTA)).toBeTruthy();
    expect(await screen.findByText('Atlas Locadora')).toBeTruthy();
  });
});
