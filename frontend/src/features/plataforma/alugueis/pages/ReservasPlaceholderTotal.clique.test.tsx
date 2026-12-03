// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, respondeCom, respostaAdiada } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaReserva, PaginaCompras } from '@/types/plataformaCompras';
import ReservasPlataformaPagina from './ReservasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_RESERVAS = '/api/plataforma/alugueis/reservas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const ROTA = '/back-office/plataforma/alugueis/reservas?pagina=1';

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

function paginaComTotal(total: number, numero: number): PaginaCompras<LinhaReserva> {
  return { itens: [LINHA], total, pagina: numero, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
}

function paginaDoPedido(parametros: unknown): number {
  return (parametros as { pagina?: number } | undefined)?.pagina ?? 1;
}

/** Casca com o título (h1), um botão que muda o endereço (como um filtro) e o Outlet. */
function Casca() {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const navegar = useNavigate();
  return (
    <>
      <h1 ref={refTitulo} tabIndex={-1}>
        {MENSAGEM_COMPRAS_MENU_ALUGUEIS}
      </h1>
      <button type="button" onClick={() => navegar('?pagina=4&situacao=CONFIRMADA')}>
        Ir para a página 4 com outro filtro
      </button>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

async function esperarRespostas(): Promise<void> {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

describe('Reservas: total da página com dado anterior (placeholder) não mexe no endereço', () => {
  it('com a consulta nova em andamento, o endereço fica em pagina=4 e só muda com a resposta, com o total novo', async () => {
    const adiada = respostaAdiada();
    definirRota('GET', CAMINHO_RESERVAS, (chamada) =>
      paginaDoPedido(chamada.parametros) === 4 ? adiada.resposta(chamada) : paginaComTotal(25, 1),
    );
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
      { rota: ROTA },
    );
    const user = userEvent.setup();

    await screen.findByRole('link', { name: 'AV-00007' });
    await user.click(screen.getByRole('button', { name: 'Ir para a página 4 com outro filtro' }));
    await waitFor(() =>
      expect(chamadasDe('GET', CAMINHO_RESERVAS).some((chamada) => paginaDoPedido(chamada.parametros) === 4)).toBe(true),
    );

    // Enquanto a resposta da página 4 não chega, o total antigo (25 = 2 páginas) não pode mandar a página para a 2.
    await esperarRespostas();
    expect(sonda.busca).toContain('pagina=4');
    expect(sonda.busca).not.toContain('pagina=2');

    adiada.liberar(paginaComTotal(100, 4));
    await esperarRespostas();
    expect(sonda.busca).toContain('pagina=4');
    expect(sonda.busca).not.toContain('pagina=2');
  });
});
