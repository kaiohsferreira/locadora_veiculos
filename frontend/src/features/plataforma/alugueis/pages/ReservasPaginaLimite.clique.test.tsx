// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaReserva, PaginaCompras } from '@/types/plataformaCompras';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS = '/api/plataforma/alugueis/reservas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const LINHA: LinhaReserva = {
  idReserva: 7,
  codigo: 'AV-00007',
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  nomeCategoria: 'Econômico',
  dataReserva: '2026-11-01T09:00:00',
  dataRetiradaPrevista: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  diarias: 3,
  situacao: 'CONFIRMADA',
  valorEstimado: 450,
};

function pagina(total: number): PaginaCompras<LinhaReserva> {
  return { itens: [LINHA], total, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
}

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

/** Lê o endereço atual a cada renderização (a sonda não muda a tela). */
function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

function renderizarComTotal(total: number, rota: string): { buscaUrl: () => string } {
  definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina(total)));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
  const sonda = { busca: '' };
  renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    { rota },
  );
  return { buscaUrl: () => sonda.busca };
}

describe('Reservas: página além do total e número inválido no endereço', () => {
  it('?pagina=5 com total 30 vai para a última página (2) com replace, sem deixar o 5 no endereço', async () => {
    const tela = renderizarComTotal(30, '/back-office/plataforma/alugueis/reservas?pagina=5');

    await waitFor(() => expect(tela.buscaUrl()).toContain('pagina=2'));
    expect(tela.buscaUrl()).not.toContain('pagina=5');
  });

  it('?pagina=2 com total 30 fica como está (a página existe)', async () => {
    const tela = renderizarComTotal(30, '/back-office/plataforma/alugueis/reservas?pagina=2');

    await screen.findByText('AV-00007');
    expect(tela.buscaUrl()).toContain('pagina=2');
  });

  it('?pagina=2 com total 0 vai para a página 1 (o parâmetro sai do endereço)', async () => {
    const tela = renderizarComTotal(0, '/back-office/plataforma/alugueis/reservas?pagina=2');

    await waitFor(() => expect(tela.buscaUrl()).not.toContain('pagina=2'));
  });

  it('?pagina=abc e ?reserva=0 saem do endereço sem chamar o detalhe', async () => {
    const tela = renderizarComTotal(30, '/back-office/plataforma/alugueis/reservas?pagina=abc&reserva=0');

    await screen.findByText('AV-00007');
    await waitFor(() => {
      expect(tela.buscaUrl()).not.toContain('pagina=abc');
      expect(tela.buscaUrl()).not.toContain('reserva=0');
    });
  });
});
