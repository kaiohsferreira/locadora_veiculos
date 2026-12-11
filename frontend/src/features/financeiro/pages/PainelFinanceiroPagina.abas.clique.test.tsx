// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import {
  MENSAGEM_FINANCEIRO_ACAO_REGISTRAR_PAGAMENTO,
  MENSAGEM_FINANCEIRO_BOTAO_CANCELAR,
  MENSAGEM_FINANCEIRO_DIALOGO_TITULO,
} from '@/lib/mensagensPainelFinanceiro';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui/aviso/AvisoProvider';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import type { RespostaIndicadoresFinanceiros, RespostaTitulosFinanceiros, TituloFinanceiro } from '@/types/painelFinanceiro';
import { chamadasDe, definirRota, respondeCom } from '@/test/apiDeMentira';
import { criarClienteTeste } from '@/test/clique';
import PainelFinanceiroPagina from './PainelFinanceiroPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_INDICADORES = '/api/painel/financeiro';
const CAMINHO_TITULOS = '/api/painel/financeiro/titulos';
const CAMINHO_OPCOES = '/api/plataforma/locadoras/opcoes';
const ROTULO_CUSTOS = 'Custos e resultado';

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

/** Quarenta títulos (duas páginas de vinte): dá para ir à página 2 antes de trocar de aba. */
const TITULOS: RespostaTitulosFinanceiros = {
  quantidadeTodos: 40,
  quantidadeEmAtraso: 40,
  quantidadeVenceHoje: 0,
  quantidadePagosRecentes: 0,
  pagina: { itens: [titulo({ idPagamento: 1 })], total: 40, pagina: 1, tamanhoPagina: 20 },
};

function usuarioComCargo(cargo: CargoFuncionario): UsuarioSessao {
  return { nome: 'Teste', perfil: 'funcionario', cargo, empresaOperadora: false };
}

function renderizarPagina(usuario: UsuarioSessao): void {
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
        <AvisoProvider>
          <MemoryRouter initialEntries={['/']}>
            <PainelFinanceiroPagina />
          </MemoryRouter>
        </AvisoProvider>
      </AutenticacaoContexto.Provider>
    </QueryClientProvider>,
  );
}

function prepararRotas(): void {
  definirRota('GET', CAMINHO_INDICADORES, respondeCom(INDICADORES));
  definirRota('GET', CAMINHO_TITULOS, respondeCom(TITULOS));
  definirRota('GET', CAMINHO_OPCOES, respondeCom({ itens: [], truncado: false, limite: 200 }));
}

/** Parâmetros da última chamada da tabela (o que a tela pediu por último). */
function ultimaChamadaTitulos(): Record<string, unknown> {
  const chamadas = chamadasDe('GET', CAMINHO_TITULOS);
  return chamadas[chamadas.length - 1].parametros as Record<string, unknown>;
}

describe('PainelFinanceiroPagina: abas e paginação', () => {
  it('trocar de aba pede a aba escolhida à API e volta para a página 1, mesmo estando na página 2', async () => {
    prepararRotas();
    renderizarPagina(usuarioComCargo('FINANCEIRO'));
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Próxima página' }));
    await waitFor(() => expect(ultimaChamadaTitulos()).toEqual({ aba: 'TODOS', pagina: 2, tamanhoPagina: 20 }));

    await user.click(await screen.findByRole('button', { name: 'Em atraso (40)' }));

    await waitFor(() => expect(ultimaChamadaTitulos()).toEqual({ aba: 'EM_ATRASO', pagina: 1, tamanhoPagina: 20 }));
    expect(screen.getByRole('button', { name: 'Em atraso (40)' }).getAttribute('aria-pressed')).toBe('true');
  });
});

/** Duas linhas de títulos diferentes, para provar que o diálogo mostra os dados da linha clicada. */
const DOIS_TITULOS: RespostaTitulosFinanceiros = {
  quantidadeTodos: 2,
  quantidadeEmAtraso: 2,
  quantidadeVenceHoje: 0,
  quantidadePagosRecentes: 0,
  pagina: {
    itens: [
      titulo({ idPagamento: 1, origemStr: 'Locação nº 12', clienteNome: 'Ana Souza', valor: 350, valorStr: 'R$ 350,00' }),
      titulo({ idPagamento: 2, origemStr: 'Locação nº 13', clienteNome: 'Carlos Lima', valor: 980, valorStr: 'R$ 980,00' }),
    ],
    total: 2,
    pagina: 1,
    tamanhoPagina: 20,
  },
};

describe('PainelFinanceiroPagina: "Registrar pagamento" abre o diálogo do título da linha', () => {
  it('o botão da segunda linha abre o diálogo com os dados dela; cancelar fecha sem chamar a baixa', async () => {
    definirRota('GET', CAMINHO_INDICADORES, respondeCom(INDICADORES));
    definirRota('GET', CAMINHO_TITULOS, respondeCom(DOIS_TITULOS));
    definirRota('GET', CAMINHO_OPCOES, respondeCom({ itens: [], truncado: false, limite: 200 }));
    renderizarPagina(usuarioComCargo('FINANCEIRO'));
    const user = userEvent.setup();

    const botoes = await screen.findAllByRole('button', { name: MENSAGEM_FINANCEIRO_ACAO_REGISTRAR_PAGAMENTO });
    expect(botoes).toHaveLength(2);
    await user.click(botoes[1]);

    const dialogo = await screen.findByRole('dialog', { name: MENSAGEM_FINANCEIRO_DIALOGO_TITULO });
    expect(dialogo.textContent).toContain('Locação nº 13');
    expect(dialogo.textContent).toContain('Carlos Lima');
    expect(dialogo.textContent).toContain('R$ 980,00');
    expect(dialogo.textContent).not.toContain('Ana Souza');

    await user.click(within(dialogo).getByRole('button', { name: MENSAGEM_FINANCEIRO_BOTAO_CANCELAR }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: MENSAGEM_FINANCEIRO_DIALOGO_TITULO })).toBeNull());
    expect(chamadasDe('PATCH', '/api/pagamentos/1/baixa')).toHaveLength(0);
    expect(chamadasDe('PATCH', '/api/pagamentos/2/baixa')).toHaveLength(0);
  });
});

describe('PainelFinanceiroPagina: link "Custos e resultado" por cargo', () => {
  it.each<CargoFuncionario>(['ADMINISTRADOR', 'GESTOR_FROTA'])('%s vê o link de custos', async (cargo) => {
    prepararRotas();
    renderizarPagina(usuarioComCargo(cargo));

    expect(await screen.findByRole('link', { name: ROTULO_CUSTOS })).toBeTruthy();
  });

  it('FINANCEIRO não vê o link de custos (fora dos cargos da rota de custos)', async () => {
    prepararRotas();
    renderizarPagina(usuarioComCargo('FINANCEIRO'));

    await screen.findByRole('button', { name: 'Em atraso (40)' });
    expect(screen.queryByRole('link', { name: ROTULO_CUSTOS })).toBeNull();
  });
});
