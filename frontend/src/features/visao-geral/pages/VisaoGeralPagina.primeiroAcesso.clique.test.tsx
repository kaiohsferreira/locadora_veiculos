// @vitest-environment jsdom
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CAMINHOS } from '@/routes/caminhos';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { chamadasDe, definirRota, respondeCom, respostasEmSequencia } from '@/test/apiDeMentira';
import { renderizarComoFuncionario, type ResultadoRenderizacao } from '@/test/clique';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagensConsultaPlataforma';
import { MENSAGEM_PAINEL_FROTA_TITULO } from '@/lib/mensagensPainel';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { RespostaVisaoGeral } from '@/types/painel';
import VisaoGeralPagina from './VisaoGeralPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_PAINEL = '/api/painel/visao-geral';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const ID_TITULO_BOAS_VINDAS = 'titulo-boas-vindas';

const PAINEL_BASE: RespostaVisaoGeral = {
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
  taxaOcupacaoPercentual: 0,
  veiculosLocados: 0,
  totalVeiculos: 0,
  locacoesAtivas: 0,
  devolucoesPrevistasHoje: 0,
  frotaPorSituacao: [],
  veiculosNovosNoMes: 0,
};

/** Resposta do painel com a flag de primeiro acesso dada (tela 40 quando verdadeira). */
function painel(primeiroAcesso: boolean): RespostaVisaoGeral {
  return { ...PAINEL_BASE, primeiroAcesso };
}

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 3, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 4, nomeFantasia: 'Norte Veículos', cidade: 'Recife', uf: 'PE', desativada: false },
  ],
  truncado: false,
  limite: 200,
};

/** Sessão da equipe da plataforma (por dentro do render de teste). */
function sessaoEquipe(): AutenticacaoContextoValor {
  return {
    usuario: { nome: 'Equipe Autovia', perfil: 'funcionario', cargo: 'ADMINISTRADOR', empresaNomeFantasia: 'Plataforma', equipeSuporteAutovia: true },
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  };
}

function renderizarVisao(equipe: boolean): ResultadoRenderizacao {
  const ui: ReactElement = equipe ? (
    <AutenticacaoContexto.Provider value={sessaoEquipe()}>
      <VisaoGeralPagina />
    </AutenticacaoContexto.Provider>
  ) : (
    <VisaoGeralPagina />
  );
  return renderizarComoFuncionario(ui, { cargo: 'ADMINISTRADOR', rota: CAMINHOS.visaoGeral, padraoRota: CAMINHOS.visaoGeral });
}

describe('Visão geral para a equipe da plataforma: sempre a tela 39, mesmo com primeiro acesso', () => {
  it('equipe com primeiroAcesso true: tela 39 com o filtro Locadora e sem a faixa de boas-vindas', async () => {
    definirRota('GET', CAMINHO_PAINEL, respondeCom(painel(true)));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarVisao(true);

    expect(await screen.findByText(MENSAGEM_PAINEL_FROTA_TITULO)).toBeTruthy();
    expect(await screen.findByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeTruthy();
    expect(document.getElementById(ID_TITULO_BOAS_VINDAS)).toBeNull();
  });

  it('trocar a locadora com o foco no select, e a resposta passando a primeiroAcesso true: mesmo select e foco mantido', async () => {
    definirRota('GET', CAMINHO_PAINEL, respostasEmSequencia(respondeCom(painel(false)), respondeCom(painel(true))));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarVisao(true);
    const user = userEvent.setup();

    const select = await screen.findByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA });
    await screen.findByRole('option', { name: 'Norte Veículos' });
    await user.selectOptions(select, '4');
    expect(document.activeElement).toBe(select);

    await waitFor(() => {
      const chamadas = chamadasDe('GET', CAMINHO_PAINEL);
      expect(chamadas[chamadas.length - 1]?.parametros).toEqual({ periodo: 'TRINTA_DIAS', idLocadora: 4 });
    });
    expect(await screen.findByText(MENSAGEM_PAINEL_FROTA_TITULO)).toBeTruthy();
    expect(document.getElementById(ID_TITULO_BOAS_VINDAS)).toBeNull();
    expect(screen.getByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBe(select);
    expect(document.activeElement).toBe(select);
  });
});

describe('Visão geral fora da equipe: a tela 40 segue igual a hoje', () => {
  it('primeiroAcesso true: tela 40 com a faixa de boas-vindas e sem filtro nem chamada às opções', async () => {
    definirRota('GET', CAMINHO_PAINEL, respondeCom(painel(true)));
    definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
    renderizarVisao(false);

    await waitFor(() => expect(document.getElementById(ID_TITULO_BOAS_VINDAS)).not.toBeNull());
    expect(screen.queryByText(MENSAGEM_PAINEL_FROTA_TITULO)).toBeNull();
    expect(screen.queryByRole('combobox', { name: MENSAGEM_CONSULTA_ROTULO_LOCADORA })).toBeNull();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);
  });
});
