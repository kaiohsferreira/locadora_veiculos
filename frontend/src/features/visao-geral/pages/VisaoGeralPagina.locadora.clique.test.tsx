// @vitest-environment jsdom
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CAMINHOS } from '@/routes/caminhos';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagensConsultaPlataforma';
import { MENSAGEM_PAINEL_FROTA_TITULO } from '@/lib/mensagens';
import { MENSAGEM_VISAO_BOTAO_CADASTRAR } from '@/lib/mensagensPainel';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { RespostaVisaoGeral } from '@/types/painel';
import { PERIODO_PADRAO_VISAO_GERAL } from '@/types/painel';
import VisaoGeralPagina from './VisaoGeralPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_PAINEL = '/api/painel/visao-geral';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';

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

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 3, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 4, nomeFantasia: 'Norte Veículos', cidade: 'Recife', uf: 'PE', desativada: false },
  ],
  truncado: false,
  limite: 200,
};

function prepararRespostas(): void {
  definirRota('GET', CAMINHO_PAINEL, respondeCom(PAINEL));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
}

/** Sessão da equipe da plataforma (por dentro do render de teste). */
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

function renderizarVisao(opcoes: { equipe: boolean; rota?: string }): ResultadoRenderizacao {
  const ui: ReactElement = <VisaoGeralPagina />;
  const conteudo = opcoes.equipe ? (
    <AutenticacaoContexto.Provider value={sessaoEquipe()}>{ui}</AutenticacaoContexto.Provider>
  ) : (
    ui
  );
  return renderizarComoFuncionario(conteudo, {
    cargo: 'ADMINISTRADOR',
    rota: opcoes.rota ?? CAMINHOS.visaoGeral,
    padraoRota: CAMINHOS.visaoGeral,
  });
}

/** Parâmetros da última consulta do painel. */
function ultimoPainel(): Record<string, unknown> {
  const chamadas = chamadasDe('GET', CAMINHO_PAINEL);
  const ultima = chamadas[chamadas.length - 1];
  expect(ultima, 'o painel deveria ter sido consultado').toBeDefined();
  return ultima.parametros as Record<string, unknown>;
}

describe('Visão geral (tela 39) fora da equipe da plataforma: nada muda', () => {
  it('sem filtro Locadora, sem chamada às opções, e a consulta leva só o período', async () => {
    prepararRespostas();
    renderizarVisao({ equipe: false });

    expect(await screen.findByText(MENSAGEM_PAINEL_FROTA_TITULO)).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
    expect(ultimoPainel()).toEqual({ periodo: PERIODO_PADRAO_VISAO_GERAL });
  });

  it('mantém o botão de cadastrar veículo do cabeçalho', async () => {
    prepararRespostas();
    renderizarVisao({ equipe: false });

    // O ícone do botão é decorativo: o nome do link é só o texto.
    expect(await screen.findByRole('link', { name: MENSAGEM_VISAO_BOTAO_CADASTRAR })).toBeTruthy();
  });
});

describe('Visão geral para a equipe da plataforma: os cartões respeitam a locadora escolhida', () => {
  it('mostra o filtro Locadora e, ao trocar, a consulta do painel leva o idLocadora', async () => {
    prepararRespostas();
    renderizarVisao({ equipe: true });
    const user = userEvent.setup();

    const filtro = await screen.findByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA });
    await screen.findByRole('option', { name: 'Norte Veículos' });
    await user.selectOptions(filtro, '4');

    await waitFor(() => expect(ultimoPainel()).toEqual({ periodo: PERIODO_PADRAO_VISAO_GERAL, idLocadora: 4 }));
  });

  it('a locadora na URL (?locadora=3) já entra na primeira consulta do painel', async () => {
    prepararRespostas();
    renderizarVisao({ equipe: true, rota: `${CAMINHOS.visaoGeral}?locadora=3` });

    await screen.findByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA });
    await waitFor(() => expect(ultimoPainel()).toEqual({ periodo: PERIODO_PADRAO_VISAO_GERAL, idLocadora: 3 }));
  });

  it('erro nas opções não derruba os cartões: a consulta segue sem idLocadora', async () => {
    definirRota('GET', CAMINHO_PAINEL, respondeCom(PAINEL));
    definirRota('GET', CAMINHO_OPCOES, falhaCom(500, 'Falha ao carregar as locadoras.'));
    renderizarVisao({ equipe: true });

    await waitFor(() => expect(chamadasDe('GET', CAMINHO_PAINEL).length).toBeGreaterThan(0));
    expect(ultimoPainel()).not.toHaveProperty('idLocadora');
    expect(await screen.findByText(MENSAGEM_PAINEL_FROTA_TITULO)).toBeTruthy();
  });
});
