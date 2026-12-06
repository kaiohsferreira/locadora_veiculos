// @vitest-environment jsdom
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CAMINHOS } from '@/routes/caminhos';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA, MENSAGEM_CONSULTA_TODAS_LOCADORAS } from '@/lib/mensagensConsultaPlataforma';
import {
  MENSAGEM_FROTA_BOTAO_CADASTRAR,
  MENSAGEM_FROTA_LIMPAR_TITULO,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA,
  mensagemFrotaEditarDoVeiculo,
  mensagemFrotaVerDetalhesDoVeiculo,
} from '@/lib/mensagensFrota';
import type { Pagina } from '@/types/api';
import type { CategoriaVeiculo } from '@/types/categorias';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { RespostaVisaoGeral } from '@/types/painel';
import type { VeiculoRetorno } from '@/types/veiculos';

import { ProvedorFiltrosFrota } from '@/features/frota/listagem/ProvedorFiltrosFrota';
import ListagemFrotaPagina from './ListagemFrotaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_VEICULOS = '/api/veiculos';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const CAMINHO_PAINEL = '/api/painel/visao-geral';
const CAMINHO_CATEGORIAS = '/api/categorias';

const VEICULO: VeiculoRetorno = {
  idVeiculo: 7,
  idLocadora: 3,
  idCategoria: 2,
  categoriaNome: 'Grupo B',
  placa: 'BRA2E19',
  chassi: '9BD1237A8P849102',
  renavam: '00984521360',
  marca: 'Fiat',
  modelo: 'Argo Drive 1.0',
  anoFabricacao: 2023,
  anoModelo: 2024,
  cor: null,
  kmAtual: 24850,
  valorDiaria: 229,
  valorDiariaStr: 'R$ 229,00',
  valorVenda: null,
  valorVendaStr: '',
  status: 'DISPONIVEL',
  dataAquisicao: null,
  dataAquisicaoStr: '',
  fornecedor: null,
  numeroNotaFiscalCompra: null,
  locadoraNomeFantasia: 'Rota Sul',
  locadoraCidade: 'Campinas',
  locadoraUf: 'SP',
  fotoCapa: null,
  erroFotoCapa: null,
};

const LISTA: Pagina<VeiculoRetorno> = { itens: [VEICULO], total: 1, pagina: 1, tamanhoPagina: 10 };

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 3, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 4, nomeFantasia: 'Norte Veículos', cidade: 'Recife', uf: 'PE', desativada: false },
  ],
  truncado: false,
  limite: 200,
};

const CATEGORIAS: Pagina<CategoriaVeiculo> = {
  itens: [{ idCategoria: 2, nome: 'Grupo B', descricao: 'Hatch Compacto 1.0', valorDiariaBase: 150, valorDiariaBaseStr: 'R$ 150,00' }],
  total: 1,
  pagina: 1,
  tamanhoPagina: 100,
};

const PAINEL: RespostaVisaoGeral = {
  periodo: 'TRINTA_DIAS',
  periodoInicioStr: '',
  periodoFimStr: '',
  primeiroAcesso: false,
  valoresVisiveis: false,
  receitaPeriodo: null,
  receitaPeriodoStr: '',
  aReceber: null,
  aReceberStr: '',
  quantidadeCobrancasEmAberto: 0,
  emAtraso: null,
  emAtrasoStr: '',
  quantidadeCobrancasVencidas: 0,
  taxaOcupacaoPercentual: 68,
  veiculosLocados: 34,
  totalVeiculos: 50,
  locacoesAtivas: 34,
  devolucoesPrevistasHoje: 5,
  frotaPorSituacao: [
    { situacao: 'LOCADO', quantidade: 34 },
    { situacao: 'DISPONIVEL', quantidade: 9 },
    { situacao: 'RESERVADO', quantidade: 3 },
    { situacao: 'MANUTENCAO', quantidade: 4 },
    { situacao: 'VENDIDO', quantidade: 1 },
    { situacao: 'BAIXADO', quantidade: 2 },
  ],
  veiculosNovosNoMes: 32,
};

/** Respostas de todas as rotas da tela 12. `opcoesFalham` faz o filtro da equipe receber erro. */
function prepararRespostas(opcoesFalham = false): void {
  definirRota('GET', CAMINHO_VEICULOS, respondeCom(LISTA));
  definirRota('GET', CAMINHO_CATEGORIAS, respondeCom(CATEGORIAS));
  definirRota('GET', CAMINHO_PAINEL, respondeCom(PAINEL));
  definirRota('GET', CAMINHO_OPCOES, opcoesFalham ? falhaCom(500, 'Falha ao carregar as locadoras.') : respondeCom(OPCOES));
}

/** Query string atual da navegação (lida pela sonda abaixo). */
const buscaNaUrl = { valor: '' };

/** Sonda da URL: guarda a query string a cada mudança (o `SondaRota` do teste só guarda o caminho). */
function SondaBuscaUrl() {
  const [parametros] = useSearchParams();
  useEffect(() => {
    buscaNaUrl.valor = parametros.toString();
  }, [parametros]);
  return null;
}

/** A tela 12 dentro do provedor de filtros da rota (como no roteamento de verdade). */
function telaListagem(): ReactElement {
  return (
    <>
      <SondaBuscaUrl />
      <ProvedorFiltrosFrota>
        <ListagemFrotaPagina />
      </ProvedorFiltrosFrota>
    </>
  );
}

/** Sessão da equipe da plataforma: troca o contexto de autenticação por dentro, sobre o render de teste. */
function sessaoEquipe(): AutenticacaoContextoValor {
  return {
    usuario: {
      nome: 'Equipe Autovia',
      perfil: 'funcionario',
      cargo: 'ADMINISTRADOR',
      empresaNomeFantasia: 'Plataforma',
      equipeSuporteAutovia: true,
    },
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  };
}

function renderizarListagem(opcoes: { equipe: boolean; rota?: string }): ResultadoRenderizacao {
  buscaNaUrl.valor = '';
  const ui = telaListagem();
  const conteudo = opcoes.equipe ? (
    <AutenticacaoContexto.Provider value={sessaoEquipe()}>{ui}</AutenticacaoContexto.Provider>
  ) : (
    ui
  );
  return renderizarComoFuncionario(conteudo, {
    cargo: 'ADMINISTRADOR',
    rota: opcoes.rota ?? CAMINHOS.frotaVeiculos,
    padraoRota: CAMINHOS.frotaVeiculos,
  });
}

/** Parâmetros da última chamada da listagem. */
function ultimaListagem(): Record<string, unknown> {
  const chamadas = chamadasDe('GET', CAMINHO_VEICULOS);
  const ultima = chamadas[chamadas.length - 1];
  expect(ultima, 'a listagem deveria ter sido chamada').toBeDefined();
  return ultima.parametros as Record<string, unknown>;
}

describe('Tela 12 (listagem da frota) fora da equipe da plataforma: nada muda', () => {
  it('sem filtro Locadora, sem coluna Locadora e sem chamada às opções de locadora', async () => {
    prepararRespostas();
    renderizarListagem({ equipe: false });

    expect(await screen.findByText('BRA2E19')).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
  });

  it('a listagem vai à API sem o parâmetro idLocadora', async () => {
    prepararRespostas();
    renderizarListagem({ equipe: false });

    await screen.findByText('BRA2E19');
    expect(ultimaListagem()).not.toHaveProperty('idLocadora');
  });

  it('mantém os botões de ação de hoje: Cadastrar, lápis, Detalhes e o menu de status', async () => {
    prepararRespostas();
    renderizarListagem({ equipe: false });

    expect(await screen.findByText('BRA2E19')).toBeTruthy();
    expect(screen.getByText(MENSAGEM_FROTA_BOTAO_CADASTRAR)).toBeTruthy();
    expect(screen.getByLabelText(mensagemFrotaEditarDoVeiculo('BRA2E19'))).toBeTruthy();
    expect(screen.queryByLabelText(mensagemFrotaVerDetalhesDoVeiculo('BRA2E19'))).toBeNull();
    expect(screen.getByLabelText('Menu operacional do veículo BRA2E19')).toBeTruthy();
  });
});

describe('Tela 12 para a equipe da plataforma: consulta com filtro e coluna Locadora', () => {
  it('mostra o filtro Locadora e a coluna depois da placa, com o nome da locadora da linha', async () => {
    prepararRespostas();
    renderizarListagem({ equipe: true });

    expect(await screen.findByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
    const cabecalhos = screen.getAllByRole('columnheader').map((th) => th.textContent?.trim());
    const posicaoPlaca = cabecalhos.indexOf(MENSAGEM_FROTA_LISTAGEM_COLUNA_PLACA);
    expect(posicaoPlaca).toBeGreaterThanOrEqual(0);
    expect(cabecalhos[posicaoPlaca + 1]).toBe(MENSAGEM_CONSULTA_ROTULO_LOCADORA);
    expect((await screen.findAllByText('Rota Sul')).length).toBeGreaterThan(0);
  });

  it('sem botões de ação: sem Cadastrar, sem lápis e sem menu de status; o Detalhes (olho) segue', async () => {
    prepararRespostas();
    renderizarListagem({ equipe: true });

    expect(await screen.findByText('BRA2E19')).toBeTruthy();
    expect(screen.queryByText(MENSAGEM_FROTA_BOTAO_CADASTRAR)).toBeNull();
    expect(screen.queryByLabelText(mensagemFrotaEditarDoVeiculo('BRA2E19'))).toBeNull();
    expect(screen.queryByLabelText('Menu operacional do veículo BRA2E19')).toBeNull();
    expect(screen.getByLabelText(mensagemFrotaVerDetalhesDoVeiculo('BRA2E19'))).toBeTruthy();
  });

  it('a locadora na URL (?locadora=3) entra na listagem desde a primeira chamada', async () => {
    prepararRespostas();
    renderizarListagem({ equipe: true, rota: `${CAMINHOS.frotaVeiculos}?locadora=3` });

    await screen.findByText('BRA2E19');
    expect(ultimaListagem()).toMatchObject({ idLocadora: 3, pagina: 1 });
  });

  it('trocar a locadora manda idLocadora à API, volta à página 1 e grava ?locadora na URL', async () => {
    prepararRespostas();
    renderizarListagem({ equipe: true });
    const user = userEvent.setup();

    const filtro = await screen.findByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA });
    await screen.findByRole('option', { name: 'Norte Veículos' });
    await user.selectOptions(filtro, '4');

    await waitFor(() => expect(ultimaListagem()).toMatchObject({ idLocadora: 4, pagina: 1 }));
    await waitFor(() => expect(buscaNaUrl.valor).toContain('locadora=4'));
  });

  it('erro nas opções do filtro não derruba a lista: a tabela segue em "Todas"', async () => {
    prepararRespostas(true);
    renderizarListagem({ equipe: true });

    expect(await screen.findByText('BRA2E19')).toBeTruthy();
    expect(ultimaListagem()).not.toHaveProperty('idLocadora');
    expect(screen.getByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
    expect(screen.getByRole('option', { name: MENSAGEM_CONSULTA_TODAS_LOCADORAS })).toBeTruthy();
  });

  it('"Limpar Filtros" com uma locadora escolhida volta a locadora para "Todas"', async () => {
    prepararRespostas();
    renderizarListagem({ equipe: true, rota: `${CAMINHOS.frotaVeiculos}?locadora=3` });
    const user = userEvent.setup();

    await screen.findByText('BRA2E19');
    await user.click(screen.getByRole('button', { name: MENSAGEM_FROTA_LIMPAR_TITULO }));

    await waitFor(() => expect(ultimaListagem()).not.toHaveProperty('idLocadora'));
  });
});
