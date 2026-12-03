// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA, MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaReserva, PaginaCompras } from '@/types/plataformaCompras';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS = '/api/plataforma/alugueis/reservas';
const CAMINHO_RESERVA_7 = `${CAMINHO_RESERVAS}/7`;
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

function pagina(itens: LinhaReserva[]): PaginaCompras<LinhaReserva> {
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

function renderizarComGavetaReserva7(): void {
  renderizarComoFuncionario(
    <Routes>
      <Route element={<Casca />}>
        <Route path="*" element={<ReservasPlataformaPagina />} />
      </Route>
    </Routes>,
    { rota: '/back-office/plataforma/alugueis/reservas?reserva=7' },
  );
}

describe('Gaveta da reserva: erros', () => {
  it('404 mostra o texto do servidor e não oferece Tentar novamente', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_RESERVA_7, falhaCom(404, 'A reserva não foi encontrada.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComGavetaReserva7();

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText('A reserva não foi encontrada.')).toBeTruthy();
    expect(within(gaveta).queryByRole('button', { name: /tentar novamente/i })).toBeNull();
  });

  it('500 mostra o título singular da gaveta e oferece Tentar novamente', async () => {
    definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
    definirRota('GET', CAMINHO_RESERVA_7, falhaCom(500, 'Falha interna.'));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComGavetaReserva7();

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText(MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA)).toBeTruthy();
    expect(within(gaveta).getByRole('button', { name: /tentar novamente/i })).toBeTruthy();
  });
});
