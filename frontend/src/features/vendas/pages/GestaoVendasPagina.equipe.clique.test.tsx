// @vitest-environment jsdom
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import type { Pagina } from '@/types/api';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { Negociacao, ResumoNegociacoes } from '@/types/gestaoVendas';
import GestaoVendasPagina from './GestaoVendasPagina';

// A rede é a API de mentira; os hooks, o filtro e a permissão são os de verdade.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_NEGOCIACOES = '/api/vendas/negociacoes';
const CAMINHO_RESUMO = '/api/vendas/negociacoes/resumo';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const ROTA_VENDAS = '/back-office/vendas';

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [{ idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false }],
  truncado: false,
  limite: 200,
};

const RESUMO: ResumoNegociacoes = {
  propostasEmAberto: 2,
  valorPropostasEmAberto: 196000,
  valorPropostasEmAbertoStr: 'R$ 196.000,00',
  emTransferencia: 0,
  vendasNoMes: 0,
  veiculosAVenda: 4,
};

/** Proposta ainda sem venda: a linha tem "Efetivar venda". */
function propostaSemVenda(id: number): Negociacao {
  return {
    idPropostaCompra: id,
    etapa: 'PROPOSTA_ENVIADA',
    dataProposta: '2026-11-20T10:00:00',
    dataPropostaStr: '20/11/2026',
    idVeiculo: 3,
    placaVeiculo: 'ABC1D23',
    marca: 'Jeep',
    modelo: 'Renegade',
    anoFabricacao: 2020,
    anoModelo: 2021,
    cor: 'Branca',
    nomeCliente: 'João Pereira',
    cpfClienteMascarado: '123.***.***-09',
    valorVenda: 98000,
    valorVendaStr: 'R$ 98.000,00',
    valorEntrada: 0,
    valorEntradaStr: 'R$ 0,00',
    numeroParcelas: 48,
    valorParcelaStr: 'R$ 1.523,95',
    idVenda: null,
    nomeVendedor: null,
    formaPagamento: null,
    numeroNotaFiscal: null,
    statusDocumentacao: null,
    dataVendaStr: null,
    fotoCapa: null,
    erroFotoCapa: null,
    idLocadora: 1,
    nomeLocadora: 'Rota Sul',
  };
}

/** Venda com documentação pendente: a linha tem o botão de avançar a documentação. */
function vendaComDocumentacaoPendente(id: number): Negociacao {
  return {
    ...propostaSemVenda(id),
    etapa: 'DOCUMENTACAO_PENDENTE',
    idVenda: 50 + id,
    nomeVendedor: 'Carla Mendes',
    statusDocumentacao: 'PENDENTE',
    dataVendaStr: '25/11/2026',
    placaVeiculo: 'XYZ9K88',
    nomeCliente: 'Ana Lima',
  };
}

function pagina(itens: readonly Negociacao[]): Pagina<Negociacao> {
  return { itens: [...itens], total: itens.length, pagina: 1, tamanhoPagina: 20 };
}

/** Sessão de ADMINISTRADOR (cargo que opera vendas numa locadora); `equipe` liga a flag da equipe da plataforma. */
function sessao(equipe: boolean): AutenticacaoContextoValor {
  const usuario: UsuarioSessao = {
    nome: 'Marina Costa',
    perfil: 'funcionario',
    cargo: 'ADMINISTRADOR',
    empresaNomeFantasia: 'AutoVia',
    equipeSuporteAutovia: equipe,
  };
  return {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  };
}

function abrirVendas(equipe: boolean): ResultadoRenderizacao {
  const cargo: CargoFuncionario = 'ADMINISTRADOR';
  const ui: ReactElement = (
    <AutenticacaoContexto.Provider value={sessao(equipe)}>
      <GestaoVendasPagina />
    </AutenticacaoContexto.Provider>
  );
  return renderizarComoFuncionario(ui, { cargo, rota: ROTA_VENDAS });
}

/** Espera a tabela com as linhas da página. */
async function tabelaCarregada(): Promise<HTMLElement> {
  const tabela = await screen.findByRole('table');
  await waitFor(() => expect(chamadasDe('GET', CAMINHO_NEGOCIACOES).length).toBeGreaterThan(0));
  await within(tabela).findByText('João Pereira');
  return tabela;
}

beforeEach(() => {
  definirRota('GET', CAMINHO_NEGOCIACOES, respondeCom(pagina([propostaSemVenda(1), vendaComDocumentacaoPendente(2)])));
  definirRota('GET', CAMINHO_RESUMO, respondeCom(RESUMO));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Gestão de vendas para a equipe da plataforma: sem controles de operação (M27)', () => {
  it('equipe com ADMINISTRADOR (que opera numa locadora): nenhuma linha mostra efetivar, avançar ou o menu', async () => {
    abrirVendas(true);
    const tabela = await tabelaCarregada();

    expect(within(tabela).queryByRole('button', { name: /Efetivar venda/ })).toBeNull();
    expect(within(tabela).queryByRole('button', { name: /Mais ações da negociação/ })).toBeNull();
    // Sobra só o "Ver detalhe" (botão de avançar e de efetivar ficam de fora): um botão por linha, duas linhas.
    expect(within(tabela).getAllByRole('button', { name: SINISTROS_VER_DETALHE })).toHaveLength(2);
    expect(within(tabela).getAllByRole('button')).toHaveLength(2);
  });

  it('controle: o mesmo ADMINISTRADOR fora da equipe vê efetivar e o menu de três pontos de cada linha', async () => {
    abrirVendas(false);
    const tabela = await tabelaCarregada();

    expect(within(tabela).getAllByRole('button', { name: /Efetivar venda/ })).toHaveLength(1);
    expect(within(tabela).getAllByRole('button', { name: /Mais ações da negociação/ })).toHaveLength(2);
    expect(within(tabela).queryByRole('button', { name: SINISTROS_VER_DETALHE })).toBeNull();
  });
});
