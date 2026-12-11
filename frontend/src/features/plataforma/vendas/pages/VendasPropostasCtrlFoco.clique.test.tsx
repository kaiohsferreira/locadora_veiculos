// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { observarCliqueCancelado, renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaProposta, LinhaVenda, PaginaCompras } from '@/types/plataformaCompras';
import PropostasPlataformaPagina from './PropostasPlataformaPagina';
import VendasPlataformaPagina from './VendasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VENDAS = '/api/plataforma/vendas';
const CAMINHO_PROPOSTAS = '/api/plataforma/vendas/propostas';
const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const ROTA_VENDAS = '/back-office/plataforma/vendas/seminovos';
const ROTA_PROPOSTAS = '/back-office/plataforma/vendas/propostas';

const BASE_LOCADORA = {
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
};

const VENDA: LinhaVenda = {
  ...BASE_LOCADORA,
  idVenda: 5,
  anoModelo: 2024,
  dataVenda: '2026-11-03',
  formaPagamento: 'A_VISTA',
  statusDocumentacao: 'PENDENTE',
  valorVenda: 61500,
};

const PROPOSTA: LinhaProposta = {
  ...BASE_LOCADORA,
  idPropostaCompra: 5,
  anoModelo: 2024,
  dataProposta: '2026-11-03T14:30:00',
  situacao: 'ENVIADA',
  valorVenda: 61500,
  valorEntrada: 10000,
  numeroParcelas: 48,
  valorParcela: 890,
};

function paginaDe<T>(itens: T[], total: number, numero = 1): PaginaCompras<T> {
  return { itens, total, pagina: numero, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
}

/** Página pedida (a primeira, se o pedido não traz) lida dos parâmetros do pedido simulado. */
function paginaDoPedido(parametros: unknown): number {
  return (parametros as { pagina?: number } | undefined)?.pagina ?? 1;
}

/** Deixa as respostas da API de mentira chegarem e o React aplicar o efeito do foco. */
async function esperarRespostas(): Promise<void> {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

/** Casca com o título (h1) e o Outlet, como na rota real. */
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

/** Lê o endereço, o tipo da última navegação (REPLACE ou PUSH) e a chave da entrada a cada renderização. */
function Localizacao({ aoMudar }: { aoMudar: (busca: string, tipo: string, chave: string) => void }) {
  const local = useLocation();
  aoMudar(local.search, useNavigationType(), local.key);
  return null;
}

type Area = 'vendas' | 'propostas';

function renderizarArea(area: Area, total: number, rota: string) {
  const caminho = area === 'vendas' ? CAMINHO_VENDAS : CAMINHO_PROPOSTAS;
  const itens: Array<LinhaVenda | LinhaProposta> = area === 'vendas' ? [VENDA] : [PROPOSTA];
  definirRota('GET', caminho, (chamada) => paginaDe(itens, total, paginaDoPedido(chamada.parametros)));
  definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
  const sonda = { busca: '', tipo: '', chaves: [] as string[] };
  renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca />}>
          <Route path="*" element={area === 'vendas' ? <VendasPlataformaPagina /> : <PropostasPlataformaPagina />} />
        </Route>
      </Routes>
      <Localizacao
        aoMudar={(busca, tipo, chave) => {
          sonda.busca = busca;
          sonda.tipo = tipo;
          if (sonda.chaves[sonda.chaves.length - 1] !== chave) sonda.chaves.push(chave);
        }}
      />
    </>,
    { rota },
  );
  return {
    busca: () => sonda.busca,
    tipo: () => sonda.tipo,
    /** Quantas vezes a entrada do endereço mudou desde a primeira (cada mudança é uma troca de endereço). */
    trocasDeEndereco: () => sonda.chaves.length - 1,
  };
}

const CASOS_AREA: Array<{ area: Area; rota: string; nomeLink: string }> = [
  { area: 'vendas', rota: ROTA_VENDAS, nomeLink: 'nº 5' },
  { area: 'propostas', rota: ROTA_PROPOSTAS, nomeLink: 'nº 5' },
];

let observador: ReturnType<typeof observarCliqueCancelado>;

describe('Vendas e propostas: clique com Ctrl ou Meta no número', () => {
  beforeEach(() => {
    observador = observarCliqueCancelado();
  });
  afterEach(() => {
    observador.parar();
  });

  it.each(CASOS_AREA.flatMap((caso) => [
    [caso.area, 'Ctrl', { ctrlKey: true }, caso],
    [caso.area, 'Meta', { metaKey: true }, caso],
  ]))('%s: %s+clique não abre a gaveta e não cancela o link', async (area, _nome, teclas, caso) => {
    renderizarArea(area, 1, caso.rota);

    const link = await screen.findByRole('link', { name: caso.nomeLink });
    fireEvent.click(link, teclas);

    expect(observador.lerCancelado()).toBe(false);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('Vendas e propostas: foco e endereço ao trocar de página', () => {
  it.each(['vendas', 'propostas'] as const)(
    '%s: voltar à página 1 (do cache, sem pedido novo) leva o foco ao título',
    async (area) => {
      renderizarArea(area, 45, area === 'vendas' ? ROTA_VENDAS : ROTA_PROPOSTAS);
      const user = userEvent.setup();
      const caminho = area === 'vendas' ? CAMINHO_VENDAS : CAMINHO_PROPOSTAS;

      await screen.findByRole('link', { name: 'nº 5' });
      await user.click(screen.getByRole('button', { name: 'Próxima página' }));
      await waitFor(() => expect(chamadasDe('GET', caminho).some((chamada) => paginaDoPedido(chamada.parametros) === 2)).toBe(true));
      await esperarRespostas();
      await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));

      const pedidosPagina1 = chamadasDe('GET', caminho).filter((chamada) => paginaDoPedido(chamada.parametros) === 1);
      await user.click(screen.getByRole('button', { name: 'Página anterior' }));
      await waitFor(() => expect(document.activeElement?.tagName).toBe('H1'));
      expect(chamadasDe('GET', caminho).filter((chamada) => paginaDoPedido(chamada.parametros) === 1)).toHaveLength(
        pedidosPagina1.length,
      );
    },
  );

  it.each(['vendas', 'propostas'] as const)(
    '%s: total 0 com ?pagina=3 faz uma troca sem empurrar histórico e sem laço de endereço',
    async (area) => {
      const tela = renderizarArea(area, 0, `${area === 'vendas' ? ROTA_VENDAS : ROTA_PROPOSTAS}?pagina=3`);

      await waitFor(() => expect(tela.busca()).not.toContain('pagina=3'));
      await act(async () => {
        await new Promise((resolver) => setTimeout(resolver, 50));
      });
      expect(tela.tipo()).toBe('REPLACE');
      expect(tela.trocasDeEndereco()).toBe(1);
    },
  );
});
