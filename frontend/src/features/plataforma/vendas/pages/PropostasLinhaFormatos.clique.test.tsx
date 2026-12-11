// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaProposta, PaginaCompras } from '@/types/plataformaCompras';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_PROPOSTAS = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

/** Formato REAL do servidor: DateTime com fração de microssegundos, sem fuso. */
const LINHA: LinhaProposta & { dataPropostaStr: string } = {
  idPropostaCompra: 9,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataProposta: '2026-12-02T13:55:26.305526',
  dataPropostaStr: '02/12/2026 13:55',
  situacao: 'ENVIADA',
  valorVenda: 61500,
  valorEntrada: 10000,
  numeroParcelas: 48,
  valorParcela: 890,
};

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

describe('propostas: linha com entrada, parcelas e data com hora do servidor', () => {
  it('mostra a data formatada (sem o texto cru com fração), a entrada e a parcela "48x de R$ 890,00"', async () => {
    const pagina: PaginaCompras<LinhaProposta> = {
      itens: [LINHA],
      total: 1,
      pagina: 1,
      tamanhoPagina: 20,
      limiteAtingido: false,
      de: null,
      ate: null,
    };
    definirRota('GET', CAMINHO_PROPOSTAS, respondeCom(pagina));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<PropostasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/vendas/propostas' },
    );

    await screen.findByRole('link', { name: 'nº 9' });
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText('02/12/2026 13:55')).toBeTruthy();
    expect(within(tabela).queryByText(/2026-12-02T13:55:26/)).toBeNull();
    expect(within(tabela).getByText('R$ 10.000,00')).toBeTruthy();
    expect(within(tabela).getByText('48x de R$ 890,00')).toBeTruthy();
  });
});
