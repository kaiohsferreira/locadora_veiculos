// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_LOCADORAS_ERRO_LISTA, MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaLocacao, LinhaReserva, PaginaCompras } from '@/types/plataformaCompras';
import LocacoesPlataformaPagina from './LocacoesPlataformaPagina';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS = '/api/plataforma/alugueis/reservas';
const CAMINHO_LOCACOES = '/api/plataforma/alugueis/locacoes';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const RESERVA: LinhaReserva = {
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

const LOCACAO: LinhaLocacao = {
  idLocacao: 5,
  idReserva: null,
  codigoReserva: null,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  dataRetirada: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  dataDevolucaoEfetiva: null,
  situacao: 'EM_ANDAMENTO',
  valorDiaria: 150,
  valorTotal: null,
};

const PAGINA_RESERVAS: PaginaCompras<LinhaReserva> = {
  itens: [RESERVA],
  total: 1,
  pagina: 1,
  tamanhoPagina: 20,
  limiteAtingido: false,
  de: null,
  ate: null,
};

const PAGINA_LOCACOES: PaginaCompras<LinhaLocacao> = {
  itens: [LOCACAO],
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
        {MENSAGEM_COMPRAS_MENU_ALUGUEIS}
      </h1>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

describe('Filtro de locadora com erro nas listas de aluguéis', () => {
  it('reservas: a falha das opções aparece junto ao filtro e a lista continua na tela', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(PAGINA_RESERVAS));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, falhaCom(500, 'Falha interna.'));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/reservas' },
    );

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_LOCADORAS_ERRO_LISTA)).toBeTruthy();
    expect(await screen.findByText('AV-00007')).toBeTruthy();
  });

  it('locações: a falha das opções aparece junto ao filtro e a lista continua na tela', async () => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(PAGINA_LOCACOES));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, falhaCom(500, 'Falha interna.'));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<LocacoesPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/locacoes' },
    );

    const alerta = await screen.findByRole('alert');
    expect(within(alerta).getByText(MENSAGEM_LOCADORAS_ERRO_LISTA)).toBeTruthy();
    expect(await screen.findByText('Atlas Locadora')).toBeTruthy();
  });
});
