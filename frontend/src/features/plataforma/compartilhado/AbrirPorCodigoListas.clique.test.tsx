// @vitest-environment jsdom
import type { ComponentType } from 'react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { chamadasDe, definirRota, falhaCom, respondeCom, respostaAdiada } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import {
  MENSAGEM_COMPRAS_ABRIR,
  MENSAGEM_COMPRAS_MENU_ALUGUEIS,
  MENSAGEM_COMPRAS_MENU_VENDAS,
  MENSAGEM_COMPRAS_CODIGO_LOCACAO,
  MENSAGEM_COMPRAS_CODIGO_PROPOSTA,
  MENSAGEM_COMPRAS_CODIGO_RESERVA,
  MENSAGEM_COMPRAS_CODIGO_VENDA,
  MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_PROPOSTA_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA,
  MENSAGEM_COMPRAS_ERRO_VENDA_NAO_ENCONTRADA,
} from '@/lib/mensagens';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { DetalheLocacao, DetalheProposta, DetalheReserva, DetalheVenda } from '@/types/plataformaCompras';
import ReservasPlataformaPagina from '@/features/plataforma/alugueis/pages/ReservasPlataformaPagina';
import LocacoesPlataformaPagina from '@/features/plataforma/alugueis/pages/LocacoesPlataformaPagina';
import VendasPlataformaPagina from '@/features/plataforma/vendas/pages/VendasPlataformaPagina';
import PropostasPlataformaPagina from '@/features/plataforma/vendas/pages/PropostasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

/*
 * Botão "Abrir" da busca pelo número, nas quatro listas de compras. O clique é no botão (nada de fireEvent.submit), para
 * que um botão preso em "carregando" (disabled) seja pego pelo teste. Cada lista tem o próprio código e o próprio detalhe.
 */

const CAMINHO_OPCOES_LOCADORAS = '/api/plataforma/locadoras/opcoes';
const OPCOES_VAZIAS = { itens: [], truncado: false, limite: 200 };
const PAGINA_VAZIA = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20, limiteAtingido: false, de: null, ate: null };

const DETALHE_RESERVA: DetalheReserva = {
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
  anoModelo: 2024,
  cor: 'Prata',
  placa: 'ABC1D23',
  idLocacaoOriginada: null,
  situacaoLocacaoOriginada: null,
};

const DETALHE_LOCACAO: DetalheLocacao = {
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
  anoModelo: 2024,
  cor: 'Prata',
  placa: 'XYZ9W87',
  kmSaida: 15000,
  kmChegada: null,
};

const DETALHE_VENDA: DetalheVenda = {
  idVenda: 7,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataVenda: '2026-11-03',
  formaPagamento: 'FINANCIAMENTO',
  statusDocumentacao: 'EM_TRANSFERENCIA',
  valorVenda: 61500,
  placa: 'XYZ9W87',
  cor: 'Prata',
  statusVeiculo: 'VENDIDO',
};

const DETALHE_PROPOSTA: DetalheProposta = {
  idPropostaCompra: 9,
  idLocadora: 1,
  nomeLocadora: 'Atlas Locadora',
  cidadeLocadora: 'Campinas',
  ufLocadora: 'SP',
  locadoraDesativada: false,
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  anoModelo: 2024,
  dataProposta: '2026-11-03T14:30:00',
  situacao: 'RECUSADA',
  valorVenda: 61500,
  valorEntrada: 10000,
  numeroParcelas: 48,
  valorParcela: 890,
  placa: 'XYZ9W87',
  cor: 'Prata',
  valorUltimaParcela: 905,
  statusVeiculo: 'DISPONIVEL',
};

interface ConfiguracaoLista {
  nome: string;
  /** Título do menu (h1 da casca), o mesmo da área da lista. */
  titulo: string;
  componente: ComponentType;
  rotaTela: string;
  caminhoLista: string;
  caminhoDetalhe: string;
  rotuloCodigo: string;
  /** Código digitado no campo (texto que o servidor e o formato aceitam para o id abaixo). */
  codigo: string;
  /** Nome do parâmetro do endereço que abre a gaveta (reserva, locacao, venda, proposta). */
  parametroGaveta: string;
  id: number;
  detalhe: unknown;
  mensagemNaoEncontrada: string;
}

const LISTAS: ConfiguracaoLista[] = [
  {
    nome: 'reservas',
    titulo: MENSAGEM_COMPRAS_MENU_ALUGUEIS,
    componente: ReservasPlataformaPagina,
    rotaTela: '/back-office/plataforma/alugueis/reservas',
    caminhoLista: '/api/plataforma/alugueis/reservas',
    caminhoDetalhe: '/api/plataforma/alugueis/reservas/7',
    rotuloCodigo: MENSAGEM_COMPRAS_CODIGO_RESERVA,
    codigo: 'AV-00007',
    parametroGaveta: 'reserva',
    id: 7,
    detalhe: DETALHE_RESERVA,
    mensagemNaoEncontrada: MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA,
  },
  {
    nome: 'locações',
    titulo: MENSAGEM_COMPRAS_MENU_ALUGUEIS,
    componente: LocacoesPlataformaPagina,
    rotaTela: '/back-office/plataforma/alugueis/locacoes',
    caminhoLista: '/api/plataforma/alugueis/locacoes',
    caminhoDetalhe: '/api/plataforma/alugueis/locacoes/12',
    rotuloCodigo: MENSAGEM_COMPRAS_CODIGO_LOCACAO,
    codigo: '12',
    parametroGaveta: 'locacao',
    id: 12,
    detalhe: DETALHE_LOCACAO,
    mensagemNaoEncontrada: MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA,
  },
  {
    nome: 'vendas',
    titulo: MENSAGEM_COMPRAS_MENU_VENDAS,
    componente: VendasPlataformaPagina,
    rotaTela: '/back-office/plataforma/vendas/seminovos',
    caminhoLista: '/api/plataforma/vendas',
    caminhoDetalhe: '/api/plataforma/vendas/7',
    rotuloCodigo: MENSAGEM_COMPRAS_CODIGO_VENDA,
    codigo: '7',
    parametroGaveta: 'venda',
    id: 7,
    detalhe: DETALHE_VENDA,
    mensagemNaoEncontrada: MENSAGEM_COMPRAS_ERRO_VENDA_NAO_ENCONTRADA,
  },
  {
    nome: 'propostas',
    titulo: MENSAGEM_COMPRAS_MENU_VENDAS,
    componente: PropostasPlataformaPagina,
    rotaTela: '/back-office/plataforma/vendas/propostas',
    caminhoLista: '/api/plataforma/vendas/propostas',
    caminhoDetalhe: '/api/plataforma/vendas/propostas/9',
    rotuloCodigo: MENSAGEM_COMPRAS_CODIGO_PROPOSTA,
    codigo: '9',
    parametroGaveta: 'proposta',
    id: 9,
    detalhe: DETALHE_PROPOSTA,
    mensagemNaoEncontrada: MENSAGEM_COMPRAS_ERRO_PROPOSTA_NAO_ENCONTRADA,
  },
];

/** Casca com o título (h1) e o Outlet, como na rota real. O título vem da configuração da lista. */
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

function Localizacao({ aoMudar }: { aoMudar: (busca: string) => void }) {
  aoMudar(useLocation().search);
  return null;
}

function renderizarLista(configuracao: ConfiguracaoLista) {
  const sonda = { busca: '' };
  const Componente = configuracao.componente;
  const resultado = renderizarComoFuncionario(
    <>
      <Routes>
        <Route element={<Casca titulo={configuracao.titulo} />}>
          <Route path="*" element={<Componente />} />
        </Route>
      </Routes>
      <Localizacao
        aoMudar={(busca) => {
          sonda.busca = busca;
        }}
      />
    </>,
    { rota: configuracao.rotaTela },
  );
  return { ...resultado, buscaUrl: () => sonda.busca };
}

function formularioDoCampo(campo: HTMLElement): HTMLFormElement {
  const formulario = campo.closest('form');
  if (formulario === null) throw new Error('Formulário do código não encontrado.');
  return formulario;
}

describe.each(LISTAS)('botão Abrir pelo número: $nome', (configuracao) => {
  it('T1a: ao entrar na página, o botão Abrir está habilitado e sem aria-busy', async () => {
    definirRota('GET', configuracao.caminhoLista, respondeCom(PAGINA_VAZIA));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom(OPCOES_VAZIAS));
    renderizarLista(configuracao);

    const botao = (await screen.findByRole('button', { name: MENSAGEM_COMPRAS_ABRIR })) as HTMLButtonElement;
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-busy')).toBeNull();
  });

  it('T1b: clicar no Abrir com código válido deixa o botão bloqueado com aria-busy enquanto o detalhe carrega, e depois abre a gaveta e volta ao normal', async () => {
    const adiada = respostaAdiada();
    definirRota('GET', configuracao.caminhoLista, respondeCom(PAGINA_VAZIA));
    definirRota('GET', configuracao.caminhoDetalhe, adiada.resposta);
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom(OPCOES_VAZIAS));
    const tela = renderizarLista(configuracao);
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: configuracao.rotuloCodigo });
    const botao = screen.getByRole('button', { name: MENSAGEM_COMPRAS_ABRIR }) as HTMLButtonElement;
    await user.type(campo, configuracao.codigo);
    expect(botao.disabled).toBe(false);

    await user.click(botao);
    await waitFor(() => expect(chamadasDe('GET', configuracao.caminhoDetalhe)).toHaveLength(1));
    await waitFor(() => expect(botao.disabled).toBe(true));
    await waitFor(() => expect(botao.getAttribute('aria-busy')).toBe('true'));

    adiada.liberar(configuracao.detalhe);
    await screen.findByRole('dialog');
    await waitFor(() => expect(tela.buscaUrl()).toContain(`${configuracao.parametroGaveta}=${configuracao.id}`));
    await waitFor(() => expect(botao.disabled).toBe(false));
    expect(botao.getAttribute('aria-busy')).toBeNull();
  });

  it('T1c: com o detalhe em 404, o botão volta ao normal e a mensagem do servidor aparece junto do campo, sem gaveta', async () => {
    definirRota('GET', configuracao.caminhoLista, respondeCom(PAGINA_VAZIA));
    definirRota('GET', configuracao.caminhoDetalhe, falhaCom(404, configuracao.mensagemNaoEncontrada));
    definirRota('GET', CAMINHO_OPCOES_LOCADORAS, respondeCom(OPCOES_VAZIAS));
    renderizarLista(configuracao);
    const user = userEvent.setup();

    const campo = await screen.findByRole('textbox', { name: configuracao.rotuloCodigo });
    const botao = screen.getByRole('button', { name: MENSAGEM_COMPRAS_ABRIR }) as HTMLButtonElement;
    await user.type(campo, configuracao.codigo);
    await user.click(botao);

    expect(await screen.findByText(configuracao.mensagemNaoEncontrada)).toBeTruthy();
    expect(within(formularioDoCampo(campo)).getByText(configuracao.mensagemNaoEncontrada)).toBeTruthy();
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-busy')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
