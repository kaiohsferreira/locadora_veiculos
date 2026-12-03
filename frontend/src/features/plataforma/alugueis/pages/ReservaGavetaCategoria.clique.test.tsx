// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_CAMPO_CATEGORIA, MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { DetalheReserva, LinhaReserva, PaginaCompras } from '@/types/plataformaCompras';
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

const DETALHE: DetalheReserva = {
  ...LINHA,
  anoModelo: 2024,
  cor: 'Prata',
  placa: 'ABC1D23',
  idLocacaoOriginada: null,
  situacaoLocacaoOriginada: null,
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

function prepararRespostas(detalhe: DetalheReserva): void {
  definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina([LINHA])));
  definirRota('GET', CAMINHO_RESERVA_7, respondeCom(detalhe));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

/** Valor do campo (dd) que segue o rótulo (dt) dentro da gaveta. */
async function valorDoCampo(rotulo: string): Promise<string | null> {
  const dt = await screen.findByText(rotulo, { selector: 'dt' });
  return dt.nextElementSibling?.textContent ?? null;
}

describe('Gaveta da reserva: campo Categoria', () => {
  it('mostra Categoria com o nome da categoria do veículo', async () => {
    prepararRespostas(DETALHE);
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/reservas?reserva=7' },
    );

    expect(await valorDoCampo(MENSAGEM_COMPRAS_CAMPO_CATEGORIA)).toBe('Econômico');
  });

  it('com a categoria vazia, o campo Categoria aparece com o texto de ausente', async () => {
    prepararRespostas({ ...DETALHE, nomeCategoria: '' });
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/reservas?reserva=7' },
    );

    const valor = await valorDoCampo(MENSAGEM_COMPRAS_CAMPO_CATEGORIA);
    expect(valor).not.toBeNull();
    expect(valor).not.toBe('');
    expect(valor).not.toBe('null');
    expect(valor).not.toBe('Econômico');
  });
});
