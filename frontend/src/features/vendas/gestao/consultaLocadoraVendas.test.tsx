import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AvisoProvider } from '@/components/ui';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { ErroApi } from '@/types/api';
import type { RespostaOpcoesLocadorasConsulta } from '@/types/consultaPlataforma';
import type { CargoFuncionario } from '@/types/enums';
import type { FiltroNegociacoes, Negociacao, ResumoNegociacoes } from '@/types/gestaoVendas';
import { useOpcoesLocadoras } from '@/features/consulta-plataforma/hooks/useOpcoesLocadoras';
import {
  chaveNegociacoes,
  chaveResumoNegociacoes,
  useAlterarDocumentacaoVenda,
  useEfetivarVenda,
  useNegociacoes,
  useResumoNegociacoes,
} from '@/features/vendas/hooks/useGestaoVendas';
import GestaoVendasPagina from '@/features/vendas/pages/GestaoVendasPagina';
import { podeOperarVendas } from '@/features/vendas/permissoes';
import { GESTAO_VENDAS_DETALHE_TITULO, GESTAO_VENDAS_MENU_DETALHES, textoBotaoMenuLinha } from '@/lib/mensagensGestaoVendas';
import { SINISTROS_VER_DETALHE as SINISTROS_VER_DETALHE_TEXTO } from '@/lib/mensagensSinistro';
import { JanelaDetalheNegociacao } from './JanelaDetalheNegociacao';
import { locadoraDaNegociacao } from './regrasGestaoVendas';

/** Rótulo do botão de três pontos da linha (o mesmo da tabela). */
const ROTULO_MENU_LINHA = textoBotaoMenuLinha('Jeep', 'Renegade Longitude', 'João Pereira');

// Nenhum teste chama a API: o cliente HTTP vira dublê, os hooks devolvem consultas prontas e as opções do filtro vêm de um dublê.
vi.mock('@/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

vi.mock('@/features/vendas/hooks/useGestaoVendas', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/features/vendas/hooks/useGestaoVendas')>();
  return {
    ...original,
    useNegociacoes: vi.fn(),
    useResumoNegociacoes: vi.fn(),
    useEfetivarVenda: vi.fn(),
    useAlterarDocumentacaoVenda: vi.fn(),
  };
});

vi.mock('@/features/consulta-plataforma/hooks/useOpcoesLocadoras', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/features/consulta-plataforma/hooks/useOpcoesLocadoras')>();
  return { ...original, useOpcoesLocadoras: vi.fn() };
});

// A sessão de teste: cargo e se a pessoa é da equipe da plataforma (ehEquipeSuporte = somenteConsulta).
const sessao = vi.hoisted(() => ({ cargo: 'ADMINISTRADOR' as CargoFuncionario | null, equipe: false }));
vi.mock('@/routes/autenticacao/usePermissoes', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/routes/autenticacao/usePermissoes')>();
  return {
    ...original,
    usePermissoes: () => ({
      ...original.calcularPermissoes(null),
      cargo: sessao.cargo,
      ehEquipeSuporte: sessao.equipe,
      somenteConsulta: sessao.equipe,
    }),
  };
});

const OPCOES: RespostaOpcoesLocadorasConsulta = {
  itens: [
    { idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
    { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
  ],
  truncado: false,
  limite: 200,
};

function negociacao(id: number, parcial: Partial<Negociacao> = {}): Negociacao {
  return {
    idPropostaCompra: id,
    etapa: 'PROPOSTA_ENVIADA',
    dataProposta: '2026-11-28T10:00:00',
    dataPropostaStr: '28/11/2026 10:00',
    idVeiculo: 10 + id,
    placaVeiculo: `BRA2E1${id}`,
    marca: 'Jeep',
    modelo: 'Renegade Longitude',
    anoFabricacao: 2023,
    anoModelo: 2024,
    cor: 'Preto',
    nomeCliente: 'João Pereira',
    cpfClienteMascarado: '234.***.***-89',
    valorVenda: 104500,
    valorVendaStr: 'R$ 104.500,00',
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
    ...parcial,
  };
}

const RESUMO: ResumoNegociacoes = {
  propostasEmAberto: 28,
  valorPropostasEmAberto: 2450000,
  valorPropostasEmAbertoStr: 'R$ 2.450.000,00',
  emTransferencia: 8,
  vendasNoMes: 46,
  veiculosAVenda: 4,
};

function consulta<T>(parcial: Record<string, unknown>): T {
  return { data: undefined, error: null, isPending: false, isError: false, isFetching: false, isPlaceholderData: false, refetch: vi.fn(), ...parcial } as unknown as T;
}

function opcoesCarregadas(): void {
  vi.mocked(useOpcoesLocadoras).mockReturnValue({ data: OPCOES, isError: false, error: null } as unknown as ReturnType<typeof useOpcoesLocadoras>);
}

interface OpcoesRenderizar {
  rota?: string;
  lista?: Negociacao[];
  opcoesComErro?: boolean;
}

function renderizar({ rota = '/back-office/vendas', lista = [negociacao(1), negociacao(2, { idLocadora: 2, nomeLocadora: 'Velha Frota' })], opcoesComErro = false }: OpcoesRenderizar = {}): string {
  vi.mocked(useNegociacoes).mockReturnValue(consulta({ data: { itens: lista, total: lista.length, pagina: 1, tamanhoPagina: 20 } }));
  vi.mocked(useResumoNegociacoes).mockReturnValue(consulta({ data: RESUMO }));
  vi.mocked(useEfetivarVenda).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useEfetivarVenda>);
  vi.mocked(useAlterarDocumentacaoVenda).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useAlterarDocumentacaoVenda>);
  if (opcoesComErro) {
    vi.mocked(useOpcoesLocadoras).mockReturnValue({
      data: undefined,
      isError: true,
      error: new ErroApi({ status: 0, mensagem: 'Falha de teste' }),
    } as unknown as ReturnType<typeof useOpcoesLocadoras>);
  } else {
    opcoesCarregadas();
  }
  const autenticacao: AutenticacaoContextoValor = {
    usuario: { nome: 'Marina Costa', perfil: 'funcionario', cargo: sessao.cargo ?? undefined, empresaNomeFantasia: 'AutoVia' },
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  };
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={autenticacao}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[rota]}>
          <AvisoProvider>
            <GestaoVendasPagina />
          </AvisoProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </AutenticacaoContexto.Provider>,
  );
}

function filtroPedido(): FiltroNegociacoes {
  const chamadas = vi.mocked(useNegociacoes).mock.calls;
  return chamadas[chamadas.length - 1][0];
}

function idLocadoraPedida(): number | null | undefined {
  const chamadas = vi.mocked(useNegociacoes).mock.calls;
  return chamadas[chamadas.length - 1][1];
}

beforeEach(() => {
  vi.mocked(useNegociacoes).mockReset();
  vi.mocked(useResumoNegociacoes).mockReset();
  vi.mocked(useOpcoesLocadoras).mockReset();
  sessao.cargo = 'ADMINISTRADOR';
  sessao.equipe = false;
});

afterEach(() => {
  sessao.equipe = false;
});

describe('Vendas para quem não é da equipe da plataforma: tela igual à de sempre', () => {
  it('sem filtro "Locadora", sem coluna, sem ação de consulta e sem chamada às opções', () => {
    const html = renderizar();

    expect(html).not.toContain('Todas as locadoras');
    expect(html).not.toContain('>Locadora<');
    expect(html).not.toContain(SINISTROS_VER_DETALHE_TEXTO);
    expect(vi.mocked(useOpcoesLocadoras)).toHaveBeenCalledWith(false);
  });

  it('a lista e o resumo não recebem locadora: a chave é a de sempre', () => {
    renderizar();

    expect(idLocadoraPedida()).toBeUndefined();
    expect(vi.mocked(useResumoNegociacoes).mock.calls[0][0]).toBeUndefined();
  });

  it('continua com os botões de ação de quem opera (ADMINISTRADOR)', () => {
    const html = renderizar({ lista: [negociacao(1)] });

    expect(html).toContain('Efetivar venda');
    expect(html).toContain(ROTULO_MENU_LINHA);
  });

  it('a chave de cache sem locadora é a de antes (sem o id no fim)', () => {
    const filtro: FiltroNegociacoes = { pagina: 1, tamanhoPagina: 20 };

    expect(chaveNegociacoes(filtro)).toEqual(['vendas', 'gestao', 'negociacoes', filtro]);
    expect(chaveResumoNegociacoes()).toEqual(['vendas', 'gestao', 'resumo']);
  });
});

describe('Vendas para a equipe da plataforma: consulta, sem gravação', () => {
  beforeEach(() => {
    sessao.equipe = true;
    sessao.cargo = 'ADMINISTRADOR';
  });

  it('mostra o filtro "Locadora" em "Todas as locadoras" e a coluna "Locadora" com as locadoras das linhas', () => {
    const html = renderizar({ lista: [negociacao(1), negociacao(2, { idLocadora: 2, nomeLocadora: 'Velha Frota' })] });

    expect(html).toContain('Todas as locadoras');
    expect(html).toMatch(/<option value=""[^>]*selected/);
    // O filtro é o FiltroLocadoraConsulta (campo do sistema): o nome acessível "Locadora" vem do rótulo dele.
    expect(html).toMatch(/<select[^>]*>/);
    expect(html).toContain('>Locadora<');
    expect(html).toContain('Velha Frota');
  });

  it('sem ação de gravação: nada de Efetivar venda nem menu de três pontos; fica o "Ver detalhe"', () => {
    const html = renderizar({ lista: [negociacao(1)] });

    expect(html).not.toContain('Efetivar venda');
    expect(html).not.toContain(ROTULO_MENU_LINHA);
    expect(html).not.toContain(GESTAO_VENDAS_MENU_DETALHES);
    expect(html).toContain(SINISTROS_VER_DETALHE_TEXTO);
  });

  it('o "Ver detalhe" é descrito pela célula do veículo da mesma linha', () => {
    const html = renderizar({ lista: [negociacao(1)] });

    const descrito = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(descrito).toBeDefined();
    expect(html).toContain(`id="${descrito}"`);
  });

  it('sem locadora na URL, a lista pede sem filtro (idLocadora nulo = "Todas") e a chave inclui o nulo', () => {
    renderizar();

    expect(idLocadoraPedida()).toBeNull();
    expect(vi.mocked(useResumoNegociacoes).mock.calls[0][0]).toBeNull();
    expect(chaveNegociacoes(filtroPedido(), null)).toEqual(['vendas', 'gestao', 'negociacoes', filtroPedido(), null]);
  });

  it('com ?locadora=2 na URL, a lista e o resumo pedem a locadora 2 e o select mostra a opção', () => {
    const html = renderizar({ rota: '/back-office/vendas?locadora=2', lista: [negociacao(2, { idLocadora: 2, nomeLocadora: 'Velha Frota' })] });

    expect(idLocadoraPedida()).toBe(2);
    expect(vi.mocked(useResumoNegociacoes).mock.calls[0][0]).toBe(2);
    expect(html).toMatch(/<option value="2"[^>]*selected/);
    expect(chaveNegociacoes(filtroPedido(), 2)).not.toEqual(chaveNegociacoes(filtroPedido(), null));
  });

  it('erro nas opções não derruba a lista: aviso embaixo do select, linhas na tela e "Todas" no pedido', () => {
    const html = renderizar({ opcoesComErro: true, lista: [negociacao(1)] });

    expect(html).toContain('role="alert"');
    expect(html).toContain('Falha de teste');
    expect(html).toContain('João Pereira');
    expect(idLocadoraPedida()).toBeNull();
  });

  it('a locadora da linha vem do servidor (nomeLocadora) e a locadora desativada leva a marca', () => {
    const html = renderizar({ lista: [negociacao(2, { idLocadora: 2, nomeLocadora: 'Velha Frota' })] });

    expect(html).toContain('Velha Frota');
    expect(html).toContain('(desativada)');
  });

  it('o rodapé de estoque mostra a locadora escolhida, nunca o nome da operadora da sessão', () => {
    const html = renderizar({ rota: '/back-office/vendas?locadora=1', lista: [negociacao(1)] });

    expect(html).toContain('Status Rota Sul');
    expect(html).not.toContain('Status AutoVia');
  });
});

describe('podeOperarVendas com a equipe da plataforma', () => {
  it('sem o parâmetro, a regra de sempre (VENDEDOR e ADMINISTRADOR)', () => {
    expect(podeOperarVendas('VENDEDOR')).toBe(true);
    expect(podeOperarVendas('ADMINISTRADOR')).toBe(true);
    expect(podeOperarVendas('FINANCEIRO')).toBe(false);
  });

  it('a equipe da plataforma não opera, de nenhum cargo', () => {
    expect(podeOperarVendas('VENDEDOR', true)).toBe(false);
    expect(podeOperarVendas('ADMINISTRADOR', true)).toBe(false);
    expect(podeOperarVendas(null, true)).toBe(false);
  });
});

describe('Janela de detalhes com a locadora da equipe', () => {
  it('para a equipe, mostra a locadora logo depois do veículo', () => {
    const html = renderizarJanela(negociacao(1), true);

    expect(html).toContain(GESTAO_VENDAS_DETALHE_TITULO);
    expect(html).toContain('>Locadora<');
    expect(html).toContain('Rota Sul');
  });

  it('fora da equipe, não há campo de locadora', () => {
    const html = renderizarJanela(negociacao(1), false);

    expect(html).toContain(GESTAO_VENDAS_DETALHE_TITULO);
    expect(html).not.toContain('>Locadora<');
  });

  it('locadora da linha lida pelo helper compartilhado', () => {
    expect(locadoraDaNegociacao(negociacao(1, { idLocadora: 4, nomeLocadora: 'Norte' }))).toEqual({ idLocadora: 4, nomeLocadora: 'Norte' });
  });
});

/** Janela aberta com a linha dada; `equipe` liga o filtro de locadora (opções carregadas). */
function renderizarJanela(linha: Negociacao, equipe: boolean): string {
  return renderToStaticMarkup(
    <JanelaDetalheNegociacao
      negociacao={linha}
      aoFechar={() => undefined}
      consultaLocadora={
        equipe
          ? { ativo: true, idLocadora: null, definirLocadora: () => undefined, opcoes: { data: OPCOES, isError: false, error: null } }
          : undefined
      }
    />,
  );
}
