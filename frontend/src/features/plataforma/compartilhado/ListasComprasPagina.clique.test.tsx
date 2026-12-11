// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useRef } from 'react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_COMPRAS_MENU_ALUGUEIS, MENSAGEM_COMPRAS_MENU_VENDAS } from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { LinhaLocacao, LinhaProposta, LinhaReserva, LinhaVenda, PaginaCompras } from '@/types/plataformaCompras';
import LocacoesPlataformaPagina from '@/features/plataforma/alugueis/pages/LocacoesPlataformaPagina';
import ReservasPlataformaPagina from '@/features/plataforma/alugueis/pages/ReservasPlataformaPagina';
import PropostasPlataformaPagina from '@/features/plataforma/vendas/pages/PropostasPlataformaPagina';
import VendasPlataformaPagina from '@/features/plataforma/vendas/pages/VendasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const AVISO_CORTE = 'O filtro mostra só as 200 primeiras locadoras, por nome.';

const BASE_LOCADORA = {
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
};

const RESERVA: LinhaReserva = {
  ...BASE_LOCADORA,
  idReserva: 7,
  codigo: 'AV-00007',
  nomeCategoria: 'Econômico',
  dataReserva: '2026-11-01T09:00:00',
  dataRetiradaPrevista: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  diarias: 3,
  situacao: 'CONFIRMADA',
  valorEstimado: 450,
};

const LOCACAO: LinhaLocacao = {
  ...BASE_LOCADORA,
  idLocacao: 5,
  idReserva: null,
  codigoReserva: null,
  dataRetirada: '2026-11-05T10:00:00',
  dataDevolucaoPrevista: '2026-11-08T10:00:00',
  dataDevolucaoEfetiva: null,
  situacao: 'EM_ANDAMENTO',
  valorDiaria: 150,
  valorTotal: null,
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

function pagina<T>(itens: T[]): PaginaCompras<T> {
  return { itens, total: itens.length, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };
}

interface CasoLista {
  nome: string;
  caminho: string;
  rota: string;
  menu: string;
  elemento: () => JSX.Element;
  massa: () => void;
}

const CASOS: CasoLista[] = [
  {
    nome: 'reservas',
    caminho: '/api/plataforma/alugueis/reservas',
    rota: '/back-office/plataforma/alugueis/reservas',
    menu: MENSAGEM_COMPRAS_MENU_ALUGUEIS,
    elemento: () => <ReservasPlataformaPagina />,
    massa: () => definirRota('GET', '/api/plataforma/alugueis/reservas', respondeCom(pagina([RESERVA]))),
  },
  {
    nome: 'locações',
    caminho: '/api/plataforma/alugueis/locacoes',
    rota: '/back-office/plataforma/alugueis/locacoes',
    menu: MENSAGEM_COMPRAS_MENU_ALUGUEIS,
    elemento: () => <LocacoesPlataformaPagina />,
    massa: () => definirRota('GET', '/api/plataforma/alugueis/locacoes', respondeCom(pagina([LOCACAO]))),
  },
  {
    nome: 'vendas',
    caminho: '/api/plataforma/vendas',
    rota: '/back-office/plataforma/vendas/seminovos',
    menu: MENSAGEM_COMPRAS_MENU_VENDAS,
    elemento: () => <VendasPlataformaPagina />,
    massa: () => definirRota('GET', '/api/plataforma/vendas', respondeCom(pagina([VENDA]))),
  },
  {
    nome: 'propostas',
    caminho: '/api/plataforma/vendas/propostas',
    rota: '/back-office/plataforma/vendas/propostas',
    menu: MENSAGEM_COMPRAS_MENU_VENDAS,
    elemento: () => <PropostasPlataformaPagina />,
    massa: () => definirRota('GET', '/api/plataforma/vendas/propostas', respondeCom(pagina([PROPOSTA]))),
  },
];

/** Casca com o título (h1) e o Outlet, como na rota real. */
function Casca({ titulo }: { titulo: string }) {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={refTitulo} tabIndex={-1}>
        {titulo}
      </h1>
      <Outlet context={{ refTitulo, refFocoAba: { current: null } } satisfies ContextoAbasPlataforma} />
    </>
  );
}

function renderizarLista(caso: CasoLista) {
  caso.massa();
  renderizarComoFuncionario(
    <Routes>
      <Route element={<Casca titulo={caso.menu} />}>
        <Route path="*" element={caso.elemento()} />
      </Route>
    </Routes>,
    { rota: caso.rota },
  );
}

const COLUNAS_ESPERADAS: Record<string, readonly string[]> = {
  reservas: [
    'Código',
    'Locadora',
    'Veículo',
    'Data da reserva',
    'Retirada prevista',
    'Devolução prevista',
    'Diárias',
    'Situação',
    'Valor estimado',
  ],
  locações: [
    'Código',
    'Reserva de origem',
    'Locadora',
    'Veículo',
    'Retirada',
    'Devolução prevista',
    'Devolução efetiva',
    'Situação',
    'Diária',
    'Valor total',
  ],
  vendas: ['Código', 'Locadora', 'Veículo', 'Data da venda', 'Forma', 'Documentação', 'Valor total'],
  propostas: ['Código', 'Locadora', 'Veículo', 'Data da proposta', 'Valor do veículo', 'Entrada', 'Parcelas', 'Situação'],
};

describe('Listas de compras: o aviso de corte das locadoras aparece na página, nas quatro listas', () => {
  it.each(CASOS)('$nome: opções com truncado e limite 200 mostram o aviso exato', async (caso) => {
    definirRota(
      'GET',
      CAMINHO_OPCOES_LOCADORAS,
      respondeCom({
        itens: [{ idLocadora: 1, nomeFantasia: 'Atlas Locadora', cidade: 'Campinas', uf: 'SP', desativada: false }],
        truncado: true,
        limite: 200,
      }),
    );
    renderizarLista(caso);

    expect(await screen.findByText(AVISO_CORTE)).toBeTruthy();
  });
});

function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

/** Monta a lista com um endereço dado e lê o endereço atual a cada renderização. */
function renderizarListaNoEndereco(caso: CasoLista, endereco: string) {
  caso.massa();
  const sonda = { busca: '' };
  renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca titulo={caso.menu} />}>
          <Route path="*" element={caso.elemento()} />
        </Route>
      </Routes>
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    { rota: `${caso.rota}${endereco}` },
  );
  return { busca: () => sonda.busca };
}

const LOCADORAS_INVALIDAS = ['007', '0', '2147483648'] as const;

describe('Listas de compras: locadora inválida no endereço some sem idLocadora no pedido', () => {
  it.each(CASOS.flatMap((caso) => LOCADORAS_INVALIDAS.map((valor) => ({ ...caso, valor }))))(
    '$nome: ?locadora=$valor some do endereço e o pedido da lista sai sem idLocadora',
    async (caso) => {
      definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
      const tela = renderizarListaNoEndereco(caso, `?locadora=${caso.valor}`);

      await waitFor(() => expect(tela.busca()).not.toContain('locadora='));
      await waitFor(() => expect(chamadasDe('GET', caso.caminho).length).toBeGreaterThan(0));
      const idsDosPedidos = chamadasDe('GET', caso.caminho).map(
        (chamada) => (chamada.parametros as { idLocadora?: number }).idLocadora,
      );
      expect(idsDosPedidos.every((id) => id === undefined)).toBe(true);
    },
  );
});

describe('Listas de compras: ordem das colunas, como na especificação', () => {
  it.each(CASOS)('$nome: os cabeçalhos saem na ordem exata', async (caso) => {
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarLista(caso);

    await screen.findByText('Atlas Locadora');
    const cabecalhos = screen.getAllByRole('columnheader').map((cabecalho) => cabecalho.textContent?.trim());
    expect(cabecalhos).toEqual(COLUNAS_ESPERADAS[caso.nome]);
  });
});
