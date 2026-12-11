// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { observarCliqueCancelado, renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaLocacao, PaginaCompras } from '@/types/plataformaCompras';
import LocacoesPlataformaPagina from './LocacoesPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LOCACOES = '/api/plataforma/alugueis/locacoes';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const LINHA: LinhaLocacao = {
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

function pagina(itens: LinhaLocacao[]): PaginaCompras<LinhaLocacao> {
  return { itens, total: itens.length, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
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

let observador: ReturnType<typeof observarCliqueCancelado>;

describe('Tabela de locações: clique com Ctrl ou Meta', () => {
  beforeEach(() => {
    observador = observarCliqueCancelado();
  });
  afterEach(() => {
    observador.parar();
  });

  it.each([
    ['Ctrl', { ctrlKey: true }],
    ['Meta', { metaKey: true }],
  ])('%s+clique no número não abre a gaveta e deixa o link seguir o padrão do navegador', async (_nome, teclas) => {
    definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<LocacoesPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/locacoes' },
    );

    const link = await screen.findByRole('link', { name: 'nº 5' });
    fireEvent.click(link, teclas);

    expect(observador.lerCancelado()).toBe(false);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
