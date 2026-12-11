// @vitest-environment jsdom
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import { MENSAGEM_FROTA_BOTAO_CADASTRAR, MENSAGEM_FROTA_TITULO_PAGINA, MENSAGEM_FROTA_VAZIA_SEM_FILTRO_TITULO } from '@/lib/mensagens';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { CAMINHOS } from '@/routes/caminhos';
import { ProvedorFiltrosFrota } from '@/features/frota/listagem/ProvedorFiltrosFrota';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import type { Pagina } from '@/types/api';
import type { CategoriaVeiculo } from '@/types/categorias';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { RespostaVisaoGeral } from '@/types/painel';
import type { VeiculoRetorno } from '@/types/veiculos';
import PainelFrotaPagina from './PainelFrotaPagina';

// A rede é a API de mentira; os hooks da frota, o filtro e a permissão são os de verdade.
vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/veiculos';
const CAMINHO_PAINEL = '/api/painel/visao-geral';
const CAMINHO_CATEGORIAS = '/api/categorias';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';

const VEICULO: VeiculoRetorno = {
  idVeiculo: 7,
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

const COM_UM_VEICULO: Pagina<VeiculoRetorno> = { itens: [VEICULO], total: 1, pagina: 1, tamanhoPagina: 10 };
const SEM_VEICULOS: Pagina<VeiculoRetorno> = { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 };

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

const CATEGORIAS: Pagina<CategoriaVeiculo> = {
  itens: [{ idCategoria: 2, nome: 'Grupo B', descricao: 'Hatch Compacto 1.0', valorDiariaBase: 150, valorDiariaBaseStr: 'R$ 150,00' }],
  total: 1,
  pagina: 1,
  tamanhoPagina: 100,
};

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [{ idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false }],
  truncado: false,
  limite: 200,
};

/** Sessão de funcionário; `equipe` liga a flag da equipe da plataforma (só consulta, pela permissão de verdade). */
function sessao(cargo: CargoFuncionario, equipe: boolean): AutenticacaoContextoValor {
  const usuario: UsuarioSessao = {
    nome: 'Marina Costa',
    perfil: 'funcionario',
    cargo,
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

function prepararPainel(lista: Pagina<VeiculoRetorno>): void {
  definirRota('GET', CAMINHO_LISTA, respondeCom(lista));
  definirRota('GET', CAMINHO_PAINEL, respondeCom(PAINEL));
  definirRota('GET', CAMINHO_CATEGORIAS, respondeCom(CATEGORIAS));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
}

function abrirPainel(cargo: CargoFuncionario, equipe: boolean): ResultadoRenderizacao {
  const ui: ReactElement = (
    <AutenticacaoContexto.Provider value={sessao(cargo, equipe)}>
      <ProvedorFiltrosFrota>
        <PainelFrotaPagina />
      </ProvedorFiltrosFrota>
    </AutenticacaoContexto.Provider>
  );
  return renderizarComoFuncionario(ui, { cargo, rota: CAMINHOS.frota });
}

/** Espera a tela ter feito a consulta da lista (o cabeçalho já aparece antes dos dados). */
async function esperarListagem(): Promise<void> {
  await screen.findByRole('heading', { name: MENSAGEM_FROTA_TITULO_PAGINA, level: 1 });
  await waitFor(() => expect(chamadasDe('GET', CAMINHO_LISTA).length).toBeGreaterThan(0));
}

/**
 * Espera a tela da equipe estar carregada de verdade antes de qualquer ausência: a lista, as opções de locadora (a equipe
 * as pede) e, quando há linha, a placa dela na tabela.
 */
async function esperarPainelDaEquipeCarregado(placa?: string): Promise<void> {
  await esperarListagem();
  await waitFor(() => expect(chamadasDe('GET', CAMINHO_OPCOES).length).toBeGreaterThan(0));
  // A placa aparece na tabela e no detalhe ao lado: basta que apareça pelo menos uma vez.
  if (placa !== undefined) await screen.findAllByText(placa);
}

describe('Painel da Frota para a equipe da plataforma: sem cadastro (M15)', () => {
  it('equipe com ADMINISTRADOR (que vê o botão numa locadora): o cabeçalho não mostra Cadastrar novo veículo', async () => {
    prepararPainel(COM_UM_VEICULO);
    abrirPainel('ADMINISTRADOR', true);
    await esperarPainelDaEquipeCarregado(VEICULO.placa);

    expect(screen.queryByRole('link', { name: MENSAGEM_FROTA_BOTAO_CADASTRAR })).toBeNull();
  });

  it('equipe com ADMINISTRADOR e a frota vazia: o estado vazio não convida a cadastrar', async () => {
    prepararPainel(SEM_VEICULOS);
    abrirPainel('ADMINISTRADOR', true);
    await esperarPainelDaEquipeCarregado();

    await screen.findByText(MENSAGEM_FROTA_VAZIA_SEM_FILTRO_TITULO);
    expect(screen.queryByRole('link', { name: MENSAGEM_FROTA_BOTAO_CADASTRAR })).toBeNull();
  });

  it('controle: o mesmo ADMINISTRADOR fora da equipe vê o botão no cabeçalho', async () => {
    prepararPainel(COM_UM_VEICULO);
    abrirPainel('ADMINISTRADOR', false);
    await esperarListagem();

    expect(await screen.findByRole('link', { name: MENSAGEM_FROTA_BOTAO_CADASTRAR })).toBeTruthy();
  });

  it('controle: fora da equipe, a frota vazia convida a cadastrar', async () => {
    prepararPainel(SEM_VEICULOS);
    abrirPainel('ADMINISTRADOR', false);
    await esperarListagem();

    await screen.findByText(MENSAGEM_FROTA_VAZIA_SEM_FILTRO_TITULO);
    expect(screen.getAllByRole('link', { name: MENSAGEM_FROTA_BOTAO_CADASTRAR }).length).toBeGreaterThan(0);
  });
});
