// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_AVISO_LIMITE,
  MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_RESERVAS,
  MENSAGEM_COMPRAS_MENU_ALUGUEIS,
} from '@/lib/mensagens';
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

function renderizar() {
  return renderizarComoFuncionario(
    <Routes>
      <Route element={<Casca />}>
        <Route path="*" element={<ReservasPlataformaPagina />} />
      </Route>
    </Routes>,
    { rota: '/back-office/plataforma/alugueis/reservas' },
  );
}

function prepararLista(pagina: PaginaCompras<LinhaReserva>) {
  definirRota('GET', CAMINHO_RESERVAS, respondeCom(pagina));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

describe('ReservasPlataformaPagina: gaveta com id inexistente no endereço', () => {
  it('?reserva=99 com 404: a gaveta mostra o texto do servidor e nenhum campo vazio', async () => {
    prepararLista({ itens: [LINHA], total: 1, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null });
    definirRota('GET', '/api/plataforma/alugueis/reservas/99', falhaCom(404, MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/reservas?reserva=99' },
    );

    const gaveta = await screen.findByRole('dialog');
    expect(await within(gaveta).findByText(MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA)).toBeTruthy();
    expect(within(gaveta).queryByText('Placa')).toBeNull();
    expect(within(gaveta).queryByText('Cor')).toBeNull();
  });
});

describe('ReservasPlataformaPagina: erro das opções de locadora não derruba a lista', () => {
  it('as opções falham e a lista chega: a lista e o código continuam; o erro fica só no filtro', async () => {
    prepararLista({ itens: [LINHA], total: 1, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null });
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, falhaCom(500, 'Falha nas opções.'));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/reservas' },
    );

    expect(await screen.findByRole('link', { name: 'AV-00007' })).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_COMPRAS_ERRO_RESERVAS)).toBeNull();
  });
});

describe('ReservasPlataformaPagina: foco ao trocar de página', () => {
  it('Próxima página: o foco vai ao título depois que a página nova chega', async () => {
    definirRota('GET', CAMINHO_RESERVAS, (chamada) => {
      const pagina = (chamada.parametros as { pagina: number }).pagina;
      return { itens: [LINHA], total: 137, pagina, tamanhoPagina: 20, limiteAtingido: true, de: null, ate: null };
    });
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<ReservasPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/reservas' },
    );
    const user = userEvent.setup();
    await screen.findByRole('link', { name: 'AV-00007' });

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));

    await waitFor(() => {
      const paginas = chamadasDe('GET', CAMINHO_RESERVAS).map((chamada) => (chamada.parametros as { pagina: number }).pagina);
      expect(paginas).toContain(2);
    });
    await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));
  });
});

describe('ReservasPlataformaPagina: total real da lista', () => {
  it('com 137 reservas e limite atingido: mostra "137 reservas", o aviso e a paginação só até 100', async () => {
    prepararLista({ itens: [LINHA], total: 137, pagina: 1, tamanhoPagina: 20, limiteAtingido: true, de: null, ate: null });
    renderizar();

    expect(await screen.findByText('137 reservas', { selector: 'output' })).toBeTruthy();
    expect(screen.getByText(MENSAGEM_COMPRAS_AVISO_LIMITE)).toBeTruthy();
    expect(document.body.textContent).toContain('de 100 reservas');
    expect(document.body.textContent).not.toContain('de 137 reservas');
  });

  it('com 1 reserva: "1 reserva" no singular', async () => {
    prepararLista({ itens: [LINHA], total: 1, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null });
    renderizar();

    expect(await screen.findByText('1 reserva', { selector: 'output' })).toBeTruthy();
    expect(screen.queryByText('1 reservas', { selector: 'output' })).toBeNull();
  });

  it('com zero reservas: o total não aparece e fica só o estado vazio (sem "0 reservas" duplicado)', async () => {
    prepararLista({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null });
    renderizar();

    expect(await screen.findByText('Nenhuma reserva encontrada.')).toBeTruthy();
    expect(document.body.textContent).not.toContain('0 reservas');
    expect(document.querySelector('output')).toBeNull();
  });
});
