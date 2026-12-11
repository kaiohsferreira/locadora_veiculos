// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { RespostaIndicadoresFinanceiros, RespostaTitulosFinanceiros, TituloFinanceiro } from '@/types/painelFinanceiro';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import { chamadasDe, definirRota, falhaCom, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import PainelFinanceiroPagina from './PainelFinanceiroPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_INDICADORES = '/api/painel/financeiro';
const CAMINHO_TITULOS = '/api/painel/financeiro/titulos';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const ROTULO_LOCADORA = 'Locadora';
const ROTULO_DAR_BAIXA = 'Registrar pagamento';

const INDICADORES: RespostaIndicadoresFinanceiros = {
  de: '2026-11-01',
  ate: '2026-11-30',
  deStr: '01/11/2026',
  ateStr: '30/11/2026',
  recebidoValor: 980,
  recebidoStr: 'R$ 980,00',
  quantidadeRecebido: 1,
  aReceberValor: 0,
  aReceberStr: 'R$ 0,00',
  quantidadeAReceber: 0,
  emAtrasoValor: 350,
  emAtrasoStr: 'R$ 350,00',
  quantidadeEmAtraso: 1,
  ticketMedioValor: 980,
  ticketMedioStr: 'R$ 980,00',
  quantidadeTicket: 1,
};

function titulo(parcial: Partial<TituloFinanceiro>): TituloFinanceiro {
  return {
    idPagamento: 1,
    origem: 'LOCACAO',
    origemStr: 'Locação nº 12',
    tipo: 'DIARIA',
    tipoStr: 'Diária',
    clienteNome: 'Ana Souza',
    clienteCpfMascarado: null,
    valor: 350,
    valorStr: 'R$ 350,00',
    dataVencimentoStr: '20/11/2026',
    diasParaVencer: -10,
    situacao: 'ATRASADO',
    dataPagamentoStr: null,
    forma: null,
    podeDarBaixa: true,
    ...parcial,
  };
}

/** Quarenta títulos (duas páginas de vinte): a paginação aparece e dá para pedir a página 2. */
const TITULOS: RespostaTitulosFinanceiros = {
  quantidadeTodos: 40,
  quantidadeEmAtraso: 40,
  quantidadeVenceHoje: 0,
  quantidadePagosRecentes: 0,
  pagina: {
    itens: [
      titulo({ idPagamento: 1, idLocadora: 1, nomeLocadora: 'Rota Sul' }),
      titulo({ idPagamento: 2, origemStr: 'Locação nº 13', idLocadora: 2, nomeLocadora: 'Velha Frota' }),
    ],
    total: 40,
    pagina: 1,
    tamanhoPagina: 20,
  },
};

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

const EQUIPE: UsuarioSessao = {
  nome: 'Equipe',
  perfil: 'funcionario',
  cargo: 'FINANCEIRO',
  empresaOperadora: true,
  equipeSuporteAutovia: true,
};

const LOCADORA_COMUM: UsuarioSessao = { nome: 'Ana', perfil: 'funcionario', cargo: 'FINANCEIRO', empresaOperadora: false };

function renderizarPagina(usuario: UsuarioSessao, rota = '/') {
  const cliente = criarClienteTeste();
  const autenticacao: AutenticacaoContextoValor = {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
  render(
    <QueryClientProvider client={cliente}>
      <AutenticacaoContexto.Provider value={autenticacao}>
        <MemoryRouter initialEntries={[rota]}>
          <PainelFinanceiroPagina />
        </MemoryRouter>
      </AutenticacaoContexto.Provider>
    </QueryClientProvider>,
  );
  return cliente;
}

/** Parâmetros da última chamada da tabela (o que a tela pediu por último). */
function ultimaChamadaTitulos(): Record<string, unknown> {
  const chamadas = chamadasDe('GET', CAMINHO_TITULOS);
  return chamadas[chamadas.length - 1].parametros as Record<string, unknown>;
}

function ultimaChamadaIndicadores(): unknown {
  const chamadas = chamadasDe('GET', CAMINHO_INDICADORES);
  return chamadas[chamadas.length - 1].parametros;
}

function prepararRotas(): void {
  definirRota('GET', CAMINHO_INDICADORES, respondeCom(INDICADORES));
  definirRota('GET', CAMINHO_TITULOS, respondeCom(TITULOS));
  definirRota('GET', CAMINHO_OPCOES, respondeCom(OPCOES));
}

describe('PainelFinanceiroPagina fora da equipe: a tela de sempre', () => {
  it('sem filtro, sem coluna Locadora, com "Registrar pagamento", e sem nenhuma chamada às opções', async () => {
    prepararRotas();
    const cliente = renderizarPagina(LOCADORA_COMUM);

    expect(await screen.findByText('Locação nº 12')).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: ROTULO_LOCADORA })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: ROTULO_LOCADORA })).toBeNull();
    expect(screen.getAllByRole('button', { name: ROTULO_DAR_BAIXA }).length).toBeGreaterThan(0);
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(0);

    // A URL e os parâmetros são os de hoje: nenhum idLocadora.
    expect(ultimaChamadaIndicadores()).toBeUndefined();
    expect(ultimaChamadaTitulos()).toEqual({ aba: 'TODOS', pagina: 1, tamanhoPagina: 20 });

    // As chaves do cache também são as de hoje.
    const chaves = cliente.getQueryCache().getAll().map((consulta) => consulta.queryKey);
    expect(chaves).toContainEqual(['painel-financeiro', 'indicadores']);
    expect(chaves).toContainEqual(['painel-financeiro', 'titulos', { aba: 'TODOS', pagina: 1, tamanhoPagina: 20 }]);
  });
});

describe('PainelFinanceiroPagina na equipe da plataforma', () => {
  it('filtro "Todas as locadoras" ao abrir, coluna Locadora, e sem ação de dar baixa', async () => {
    prepararRotas();
    renderizarPagina(EQUIPE);

    expect(await screen.findByText('Locação nº 12')).toBeTruthy();
    const filtro = screen.getByRole('combobox', { name: ROTULO_LOCADORA }) as HTMLSelectElement;
    expect(filtro.value).toBe('');
    expect(screen.getByRole('option', { name: 'Todas as locadoras' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: ROTULO_LOCADORA })).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: 'Ação direta' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: ROTULO_DAR_BAIXA })).toHaveLength(0);
    // Os cartões continuam: só a ação some.
    expect(screen.getByText('Recebido no mês')).toBeTruthy();
    // "Rota Sul" também é opção do filtro: a conferência das células fica dentro da tabela.
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText('Rota Sul')).toBeTruthy();
    expect(within(tabela).getByText('Velha Frota')).toBeTruthy();
    expect(within(tabela).getByText('Santos/SP')).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Velha Frota (desativada)' })).toBeTruthy();
  });

  it('"Todas" não manda idLocadora; a lista das opções é chamada uma vez', async () => {
    prepararRotas();
    renderizarPagina(EQUIPE);

    await screen.findByText('Locação nº 12');
    expect(ultimaChamadaTitulos()).toEqual({ aba: 'TODOS', pagina: 1, tamanhoPagina: 20 });
    expect(ultimaChamadaIndicadores()).toBeUndefined();
    expect(chamadasDe('GET', CAMINHO_OPCOES)).toHaveLength(1);
  });

  it('escolher uma locadora manda idLocadora nos indicadores e na tabela, e volta à página 1', async () => {
    prepararRotas();
    const cliente = renderizarPagina(EQUIPE);
    const user = userEvent.setup();

    await screen.findByText('Locação nº 12');
    // Vai para a página 2 antes de trocar: a troca tem de voltar para a 1.
    await user.click(screen.getByRole('button', { name: 'Próxima página' }));
    await waitFor(() => expect(ultimaChamadaTitulos()).toMatchObject({ pagina: 2 }));

    await user.selectOptions(screen.getByRole('combobox', { name: ROTULO_LOCADORA }), '2');

    await waitFor(() => expect(ultimaChamadaTitulos()).toEqual({ aba: 'TODOS', pagina: 1, tamanhoPagina: 20, idLocadora: 2 }));
    await waitFor(() => expect(ultimaChamadaIndicadores()).toEqual({ idLocadora: 2 }));

    // Cache separado: "Todas" e a locadora 2 não dividem a mesma chave.
    const chaves = cliente.getQueryCache().getAll().map((consulta) => consulta.queryKey);
    expect(chaves).toContainEqual(['painel-financeiro', 'titulos', { aba: 'TODOS', pagina: 1, tamanhoPagina: 20, idLocadora: null }]);
    expect(chaves).toContainEqual(['painel-financeiro', 'titulos', { aba: 'TODOS', pagina: 1, tamanhoPagina: 20, idLocadora: 2 }]);
    expect(chaves).toContainEqual(['painel-financeiro', 'indicadores', { idLocadora: 2 }]);
  });

  it('erro nas opções não derruba a lista: o aviso aparece no filtro e a tabela segue em "Todas"', async () => {
    definirRota('GET', CAMINHO_INDICADORES, respondeCom(INDICADORES));
    definirRota('GET', CAMINHO_TITULOS, respondeCom(TITULOS));
    definirRota('GET', CAMINHO_OPCOES, falhaCom(500, 'Falha de teste'));
    renderizarPagina(EQUIPE, '/?locadora=2');

    expect(await screen.findByText('Locação nº 12')).toBeTruthy();
    expect(await screen.findByText('Falha de teste')).toBeTruthy();
    expect(ultimaChamadaTitulos()).toEqual({ aba: 'TODOS', pagina: 1, tamanhoPagina: 20 });
    expect(screen.getByText('Recebido no mês')).toBeTruthy();
    expect(screen.getByText('Locação nº 12')).toBeTruthy();
  });

  it('a locadora da URL (?locadora=2) vale para a tela da equipe e chega às duas consultas', async () => {
    prepararRotas();
    renderizarPagina(EQUIPE, '/?locadora=2');

    await screen.findByText('Locação nº 12');
    expect(ultimaChamadaTitulos()).toMatchObject({ idLocadora: 2 });
    expect(ultimaChamadaIndicadores()).toEqual({ idLocadora: 2 });
  });
});
