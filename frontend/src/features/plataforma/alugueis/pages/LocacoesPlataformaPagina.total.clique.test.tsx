// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_AVISO_LIMITE, MENSAGEM_COMPRAS_MENU_ALUGUEIS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaLocacao, PaginaCompras } from '@/types/plataformaCompras';
import LocacoesPlataformaPagina from './LocacoesPlataformaPagina';

describe('LocacoesPlataformaPagina: foco ao trocar de página', () => {
  it('Próxima página: o foco vai ao título depois que a página nova chega', async () => {
    const linha: LinhaLocacao = {
      idLocacao: 12,
      idLocadora: 1,
      nomeLocadora: 'Atlas Locadora',
      cidadeLocadora: 'Campinas',
      ufLocadora: 'SP',
      locadoraDesativada: false,
      marcaVeiculo: 'Fiat',
      modeloVeiculo: 'Argo',
      idReserva: 7,
      codigoReserva: 'AV-00007',
      dataRetirada: '2026-11-05T10:00:00',
      dataDevolucaoPrevista: '2026-11-08T10:00:00',
      dataDevolucaoEfetiva: null,
      situacao: 'EM_ANDAMENTO',
      valorDiaria: 150,
      valorTotal: null,
    };
    definirRota('GET', CAMINHO_LOCACOES, (chamada) => {
      const pagina = (chamada.parametros as { pagina: number }).pagina;
      return { itens: [linha], total: 137, pagina, tamanhoPagina: 20, limiteAtingido: true, de: null, ate: null };
    });
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarComoFuncionario(
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={<LocacoesPlataformaPagina />} />
        </Route>
      </Routes>,
      { rota: '/back-office/plataforma/alugueis/locacoes' },
    );
    const user = userEvent.setup();
    await screen.findByRole('link', { name: 'nº 12' });

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));

    await waitFor(() => {
      const paginas = chamadasDe('GET', CAMINHO_LOCACOES).map((chamada) => (chamada.parametros as { pagina: number }).pagina);
      expect(paginas).toContain(2);
    });
    await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));
  });
});

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LOCACOES = '/api/plataforma/alugueis/locacoes';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';

const LINHA: LinhaLocacao = {
  idLocacao: 12,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  idReserva: 7,
  codigoReserva: 'AV-00007',
  dataRetirada: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  dataDevolucaoEfetiva: null,
  situacao: 'EM_ANDAMENTO',
  valorDiaria: 150,
  valorTotal: null,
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
        <Route path="*" element={<LocacoesPlataformaPagina />} />
      </Route>
    </Routes>,
    { rota: '/back-office/plataforma/alugueis/locacoes' },
  );
}

function prepararLista(pagina: PaginaCompras<LinhaLocacao>) {
  definirRota('GET', CAMINHO_LOCACOES, respondeCom(pagina));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

describe('LocacoesPlataformaPagina: total real da lista', () => {
  it('com 137 locações e limite atingido: mostra "137 locações", o aviso e a paginação só até 100', async () => {
    prepararLista({ itens: [LINHA], total: 137, pagina: 1, tamanhoPagina: 20, limiteAtingido: true, de: null, ate: null });
    renderizar();

    expect(await screen.findByText('137 locações', { selector: 'output' })).toBeTruthy();
    expect(screen.getByText(MENSAGEM_COMPRAS_AVISO_LIMITE)).toBeTruthy();
    expect(document.body.textContent).toContain('de 100 locações');
    expect(document.body.textContent).not.toContain('de 137 locações');
  });

  it('com 1 locação: "1 locação" no singular', async () => {
    prepararLista({ itens: [LINHA], total: 1, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null });
    renderizar();

    expect(await screen.findByText('1 locação', { selector: 'output' })).toBeTruthy();
    expect(screen.queryByText('1 locações', { selector: 'output' })).toBeNull();
  });

  it('com zero locações: o total não aparece e fica só o estado vazio', async () => {
    prepararLista({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null });
    renderizar();

    expect(await screen.findByText('Nenhuma locação encontrada.')).toBeTruthy();
    expect(document.body.textContent).not.toContain('0 locações');
    expect(document.querySelector('output')).toBeNull();
  });
});
