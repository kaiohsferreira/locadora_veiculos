// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_AVISO_LIMITE,
  MENSAGEM_COMPRAS_MENU_VENDAS,
  MENSAGEM_COMPRAS_VAZIO_PROPOSTAS,
  MENSAGEM_COMPRAS_VAZIO_VENDAS,
} from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaProposta, LinhaVenda, PaginaCompras } from '@/types/plataformaCompras';
import VendasPlataformaPagina from './VendasPlataformaPagina';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS = '/api/plataforma/vendas';
const CAMINHO_PROPOSTAS = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const VENDA: LinhaVenda = {
  idVenda: 7,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataVenda: '2026-11-03',
  formaPagamento: 'FINANCIAMENTO',
  statusDocumentacao: 'EM_TRANSFERENCIA',
  valorVenda: 61500,
};

const PROPOSTA: LinhaProposta = {
  idPropostaCompra: 9,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataProposta: '2026-11-03T14:30:00',
  situacao: 'RECUSADA',
  valorVenda: 61500,
  valorEntrada: 10000,
  numeroParcelas: 48,
  valorParcela: 890,
};

function Casca({ titulo }: { titulo: string }) {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={refTitulo} tabIndex={-1}>
        {titulo}
      </h1>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

function opcoesVazias() {
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

function paginaVendas(itens: LinhaVenda[], total: number, limiteAtingido = false): PaginaCompras<LinhaVenda> {
  return { itens, total, pagina: 1, tamanhoPagina: 20, limiteAtingido, de: '2026-11-01', ate: '2026-11-30' };
}

function paginaPropostas(itens: LinhaProposta[], total: number, limiteAtingido = false): PaginaCompras<LinhaProposta> {
  return { itens, total, pagina: 1, tamanhoPagina: 20, limiteAtingido, de: '2026-11-01', ate: '2026-11-30' };
}

describe('vendas: total real, aviso de limite e singular', () => {
  it('com 137 vendas e limite atingido: "137 vendas", o aviso, e o texto da paginação só até 100', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(paginaVendas([VENDA], 137, true)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/seminovos' },
    );

    expect(await screen.findByText('137 vendas', { selector: 'output' })).toBeTruthy();
    expect(screen.getByText(MENSAGEM_COMPRAS_AVISO_LIMITE)).toBeTruthy();
    expect(document.body.textContent).toContain('de 100 vendas');
    expect(document.body.textContent).not.toContain('de 137 vendas');
  });

  it('com 1 venda: "1 venda" no singular', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(paginaVendas([VENDA], 1)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/seminovos' },
    );

    expect(await screen.findByText('1 venda', { selector: 'output' })).toBeTruthy();
    expect(screen.queryByText('1 vendas', { selector: 'output' })).toBeNull();
  });

  it('com zero vendas: o total não aparece e fica só o estado vazio', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(paginaVendas([], 0)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/seminovos' },
    );

    expect(await screen.findByText(MENSAGEM_COMPRAS_VAZIO_VENDAS)).toBeTruthy();
    expect(document.querySelector('output')).toBeNull();
    expect(document.body.textContent).not.toContain('0 vendas');
  });
});

describe('propostas e vendas: total, período e singular', () => {
  it('com 137 propostas e limite atingido: "137 propostas" e o aviso', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(paginaPropostas([PROPOSTA], 137, true)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/propostas' },
    );

    expect(await screen.findByText('137 propostas', { selector: 'output' })).toBeTruthy();
    expect(screen.getByText(MENSAGEM_COMPRAS_AVISO_LIMITE)).toBeTruthy();
  });

  it('com 1 proposta: "1 proposta" no singular', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(paginaPropostas([PROPOSTA], 1)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/propostas' },
    );

    expect(await screen.findByText('1 proposta', { selector: 'output' })).toBeTruthy();
    expect(screen.queryByText('1 propostas', { selector: 'output' })).toBeNull();
  });

  it('propostas vazias: a linha do período mostra o período que o servidor devolveu', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(paginaPropostas([], 0)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/propostas' },
    );

    expect(await screen.findByText(MENSAGEM_COMPRAS_VAZIO_PROPOSTAS)).toBeTruthy();
    expect(screen.getByText('Período de 01/11/2026 até 30/11/2026.')).toBeTruthy();
  });

  it('propostas com de e ate no endereço: os dois vão no pedido', async () => {
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(paginaPropostas([PROPOSTA], 1)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/propostas?de=2026-11-01&ate=2026-11-30' },
    );

    await screen.findByText('1 proposta', { selector: 'output' });
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_PROPOSTAS).length).toBeGreaterThan(0));
    for (const pedido of chamadasDe('GET', CAMINHO_PROPOSTAS)) {
      expect(pedido.parametros).toMatchObject({ de: '2026-11-01', ate: '2026-11-30' });
    }
  });

  it('vendas com de e ate no endereço: os dois vão no pedido', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(paginaVendas([VENDA], 1)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/seminovos?de=2026-11-01&ate=2026-11-30' },
    );

    await screen.findByText('1 venda', { selector: 'output' });
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_VENDAS).length).toBeGreaterThan(0));
    for (const pedido of chamadasDe('GET', CAMINHO_VENDAS)) {
      expect(pedido.parametros).toMatchObject({ de: '2026-11-01', ate: '2026-11-30' });
    }
  });

  it('vendas sem datas no endereço: o pedido não leva de nem ate', async () => {
    definirRota('GET', CAMINHO_VENDAS, respondeCom(paginaVendas([VENDA], 1)));
    opcoesVazias();
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca titulo={MENSAGEM_COMPRAS_MENU_VENDAS} />}>
          <Route path="*" element={<VendasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/seminovos' },
    );

    await screen.findByText('1 venda', { selector: 'output' });
    await waitFor(() => expect(chamadasDe('GET', CAMINHO_VENDAS).length).toBeGreaterThan(0));
    for (const pedido of chamadasDe('GET', CAMINHO_VENDAS)) {
      expect(pedido.parametros).not.toHaveProperty('de');
      expect(pedido.parametros).not.toHaveProperty('ate');
    }
  });
});
