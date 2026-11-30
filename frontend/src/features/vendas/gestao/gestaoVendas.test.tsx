import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { montarParametrosNegociacoes } from '@/api/gestaoVendas';
import {
  useAlterarDocumentacaoVenda,
  useEfetivarVenda,
  useNegociacoes,
  useResumoNegociacoes,
} from '@/features/vendas/hooks/useGestaoVendas';
import GestaoVendasPagina from '@/features/vendas/pages/GestaoVendasPagina';
import { ErroApi } from '@/types/api';
import type { FiltroNegociacoes, Negociacao, ResumoNegociacoes } from '@/types/gestaoVendas';
import { JanelaEfetivarVenda } from './JanelaEfetivarVenda';
import {
  escreverFiltroNegociacoes,
  formaSugerida,
  lerFiltroNegociacoes,
  normalizarNotaFiscal,
  proximaDocumentacao,
} from './regrasGestaoVendas';

// Nenhum teste chama a API: o cliente HTTP vira dublê e os hooks devolvem consultas prontas.
vi.mock('@/api/client', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
vi.mock('@/features/vendas/hooks/useGestaoVendas', () => ({
  useNegociacoes: vi.fn(),
  useResumoNegociacoes: vi.fn(),
  useEfetivarVenda: vi.fn(),
  useAlterarDocumentacaoVenda: vi.fn(),
}));

// Textos como o servidor manda.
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
    valorEntrada: 31350,
    valorEntradaStr: 'R$ 31.350,00',
    numeroParcelas: 48,
    valorParcelaStr: 'R$ 1.523,95',
    idVenda: null,
    nomeVendedor: null,
    formaPagamento: null,
    numeroNotaFiscal: null,
    statusDocumentacao: null,
    dataVendaStr: null,
    ...parcial,
  };
}

const RESUMO: ResumoNegociacoes = {
  propostasEmAberto: 28,
  valorPropostasEmAberto: 2450000,
  valorPropostasEmAbertoStr: 'R$ 2.450.000,00',
  emTransferencia: 8,
  vendasNoMes: 46,
};

function consulta<T>(parcial: Record<string, unknown>): T {
  return { data: undefined, error: null, isPending: false, isError: false, isFetching: false, isPlaceholderData: false, refetch: vi.fn(), ...parcial } as unknown as T;
}

function renderizar(lista: Record<string, unknown>, rota = '/back-office/vendas'): string {
  vi.mocked(useNegociacoes).mockReturnValue(consulta(lista));
  vi.mocked(useResumoNegociacoes).mockReturnValue(consulta({ data: RESUMO }));
  vi.mocked(useEfetivarVenda).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useEfetivarVenda>);
  vi.mocked(useAlterarDocumentacaoVenda).mockReturnValue({ mutate: vi.fn(), isPending: false } as unknown as ReturnType<typeof useAlterarDocumentacaoVenda>);
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[rota]}>
      <AvisoProvider>
        <GestaoVendasPagina />
      </AvisoProvider>
    </MemoryRouter>,
  );
}

function filtroPedido(): FiltroNegociacoes {
  const chamadas = vi.mocked(useNegociacoes).mock.calls;
  return chamadas[chamadas.length - 1][0];
}

function pagina(itens: Negociacao[], total = itens.length, tamanhoPagina = 20) {
  return { itens, total, pagina: 1, tamanhoPagina };
}

describe('GestaoVendasPagina (P6-FE-03, desenho 17)', () => {
  beforeEach(() => vi.mocked(useNegociacoes).mockReset());

  it('cabeçalho com a trilha e o título, e os cartões com os totais do servidor', () => {
    const html = renderizar({ data: pagina([]) });

    expect(html).toContain('Comercial');
    expect(html).toMatch(/aria-current="page"[^>]*>Vendas de seminovos</);
    expect(html).toMatch(/<h1[^>]*>Vendas<\/h1>/);
    expect(html).toContain('Propostas em aberto');
    expect(html).toContain('>28<');
    expect(html).toContain('R$ 2.450.000,00 em pipeline');
    expect(html).toContain('Em transferência');
    expect(html).toContain('>8<');
    expect(html).toContain('Vendas no mês');
    expect(html).toContain('>46<');
  });

  it('a linha da proposta mostra veículo, cliente com CPF mascarado, valor, parcelas e o botão de efetivar', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('BRA2E11');
    expect(html).toContain('2023/2024 • Preto');
    expect(html).toContain('CPF: 234.***.***-89');
    expect(html).toContain('R$ 104.500,00');
    expect(html).toContain('Entrada R$ 31.350,00');
    expect(html).toContain('48x de R$ 1.523,95');
    expect(html).toContain('Aguardando venda');
    expect(html).toContain('Proposta enviada');
    expect(html).toContain('Efetivar venda');
  });

  it('a linha da venda mostra o vendedor, a forma de pagamento, a etapa e o próximo passo da documentação', () => {
    const vendida = negociacao(2, {
      etapa: 'DOCUMENTACAO_PENDENTE',
      idVenda: 5,
      nomeVendedor: 'Marina Silveira',
      formaPagamento: 'FINANCIAMENTO',
      statusDocumentacao: 'PENDENTE',
    });
    const transferindo = negociacao(3, { etapa: 'EM_TRANSFERENCIA', idVenda: 6, nomeVendedor: 'Roberto Dias', formaPagamento: 'A_VISTA', statusDocumentacao: 'EM_TRANSFERENCIA' });
    const concluida = negociacao(4, { etapa: 'CONCLUIDA', idVenda: 7, nomeVendedor: 'Roberto Dias', formaPagamento: 'CONSORCIO', statusDocumentacao: 'CONCLUIDA' });
    const html = renderizar({ data: pagina([vendida, transferindo, concluida]) });

    expect(html).toContain('Marina Silveira');
    expect(html).toContain('Financiamento');
    expect(html).toContain('À vista');
    expect(html).toContain('Consórcio');
    expect(html).toContain('Documentação pendente');
    expect(html).toContain('Iniciar transferência');
    expect(html).toContain('Concluir transferência');
    expect(html).toContain('Concluída');
    expect(html).not.toContain('Efetivar venda</button>');
  });

  it('lê a etapa, a página e as linhas do endereço e mostra "Linhas por página" com o texto da paginação', () => {
    const html = renderizar({ data: pagina([negociacao(1)], 45, 10) }, '/back-office/vendas?etapa=EM_TRANSFERENCIA&pagina=2&linhas=10');

    expect(filtroPedido()).toEqual({ pagina: 2, tamanhoPagina: 10, etapa: 'EM_TRANSFERENCIA' });
    expect(html).toMatch(/<option value="EM_TRANSFERENCIA" selected="">Em transferência<\/option>/);
    expect(html).toContain('Linhas por página:');
    expect(html).toMatch(/Exibindo <span[^>]*>1–10<\/span> de <span[^>]*>45<\/span> negociações/);
  });

  it('vazia sem filtro explica de onde vêm as propostas; vazia com filtro oferece ver todas', () => {
    const semFiltro = renderizar({ data: pagina([]) });
    const comFiltro = renderizar({ data: pagina([]) }, '/back-office/vendas?etapa=CONCLUIDA');

    expect(semFiltro).toContain('Nenhuma negociação ainda');
    expect(comFiltro).toContain('Nenhuma negociação nesta etapa');
    expect(comFiltro).toContain('Ver todas');
  });

  it('carregando e erro', () => {
    const carregando = renderizar({ isPending: true });
    const erro = renderizar({ isError: true, error: new ErroApi({ status: 0, mensagem: 'Sem conexão.' }) });

    expect(carregando).toContain('aria-busy="true"');
    expect(erro).toContain('Não foi possível carregar as negociações.');
    expect(erro).toContain('Sem conexão.');
  });
});

describe('JanelaEfetivarVenda', () => {
  function abrir(n: Negociacao, erro: unknown = null): string {
    return renderToStaticMarkup(<JanelaEfetivarVenda negociacao={n} enviando={false} erro={erro} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />);
  }

  it('mostra o resumo da proposta e sugere a forma de pagamento pelas parcelas', () => {
    const financiada = abrir(negociacao(1));
    const aVista = abrir(negociacao(2, { numeroParcelas: 1, valorParcelaStr: 'R$ 104.500,00' }));

    expect(financiada).toContain('João Pereira');
    expect(financiada).toContain('R$ 104.500,00');
    expect(financiada).toMatch(/<option value="FINANCIAMENTO" selected="">Financiamento<\/option>/);
    expect(aVista).toMatch(/<option value="A_VISTA" selected="">À vista<\/option>/);
    expect(financiada).toContain('Número da nota fiscal (opcional)');
    expect(financiada).toContain('Confirmar venda');
  });

  it('mostra o 409 do servidor (RP-11) num alerta', () => {
    const html = abrir(negociacao(1), new ErroApi({ status: 409, mensagem: 'Veículo com locação em andamento não pode ser vendido (RP-11).' }));

    expect(html).toContain('role="alert"');
    expect(html).toContain('(RP-11)');
  });
});

describe('regras da gestão de vendas', () => {
  it('a documentação avança um passo e para na concluída', () => {
    expect(proximaDocumentacao('PENDENTE')).toBe('EM_TRANSFERENCIA');
    expect(proximaDocumentacao('EM_TRANSFERENCIA')).toBe('CONCLUIDA');
    expect(proximaDocumentacao('CONCLUIDA')).toBeNull();
  });

  it('sugere à vista para 1 parcela e financiamento para mais', () => {
    expect(formaSugerida(1)).toBe('A_VISTA');
    expect(formaSugerida(48)).toBe('FINANCIAMENTO');
  });

  it('nota fiscal: aparada, vazia vira nula e mais de 20 caracteres é inválida', () => {
    expect(normalizarNotaFiscal('  NF-1  ')).toEqual({ valor: 'NF-1', valida: true });
    expect(normalizarNotaFiscal('   ')).toEqual({ valor: null, valida: true });
    expect(normalizarNotaFiscal('1'.repeat(21)).valida).toBe(false);
  });

  it('endereço: lê e escreve só o que vale, ignorando o inválido', () => {
    expect(lerFiltroNegociacoes(new URLSearchParams('etapa=XYZ&pagina=0&linhas=7'))).toEqual({ pagina: 1, tamanhoPagina: 20 });
    expect(escreverFiltroNegociacoes({ pagina: 3, tamanhoPagina: 50, etapa: 'CONCLUIDA' }).toString()).toBe('etapa=CONCLUIDA&pagina=3&linhas=50');
    expect(escreverFiltroNegociacoes({ pagina: 1, tamanhoPagina: 20 }).toString()).toBe('');
  });

  it('a query da API leva a etapa só quando escolhida', () => {
    expect(montarParametrosNegociacoes({ pagina: 1, tamanhoPagina: 20 })).toEqual({ pagina: 1, tamanhoPagina: 20 });
    expect(montarParametrosNegociacoes({ pagina: 2, tamanhoPagina: 10, etapa: 'CONCLUIDA' })).toEqual({ pagina: 2, tamanhoPagina: 10, etapa: 'CONCLUIDA' });
  });
});
