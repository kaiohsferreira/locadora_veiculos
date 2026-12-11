import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AvisoProvider } from '@/components/ui';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { montarParametrosNegociacoes } from '@/api/gestaoVendas';
import { FotoCapaVeiculoVenda } from '@/features/vendas/componentes/FotoCapaVeiculoVenda';
import {
  useAlterarDocumentacaoVenda,
  useEfetivarVenda,
  useNegociacoes,
  useResumoNegociacoes,
} from '@/features/vendas/hooks/useGestaoVendas';
import GestaoVendasPagina from '@/features/vendas/pages/GestaoVendasPagina';
import { CARGOS_OPERAR_VENDAS, CARGOS_VER_VENDAS, podeOperarVendas } from '@/features/vendas/permissoes';
import { ErroApi } from '@/types/api';
import type { CargoFuncionario } from '@/types/enums';
import type { FiltroNegociacoes, Negociacao, ResumoNegociacoes } from '@/types/gestaoVendas';
import {
  APOIO_ETAPA,
  GESTAO_VENDAS_CONCLUSAO_DESCRICAO,
  GESTAO_VENDAS_DETALHE_TITULO,
  GESTAO_VENDAS_ERRO_FORMA,
  GESTAO_VENDAS_ERRO_NOTA,
  GESTAO_VENDAS_ERRO_RESUMO,
  GESTAO_VENDAS_SEM_VENDEDOR,
  ROTULO_ABA_ETAPA,
  ROTULO_ETAPA,
  textoAbaComContagem,
  textoBotaoMenuLinha,
} from '@/lib/mensagensGestaoVendas';
import { ResumoVendas } from './ResumoVendas';
import { ConfirmarConclusaoTransferencia } from './ConfirmarConclusaoTransferencia';
import { criarEsquemaEfetivacao, ehFormaPagamento } from './esquemaEfetivarVenda';
import { IndicadorEtapas } from './IndicadorEtapas';
import { JanelaDetalheNegociacao } from './JanelaDetalheNegociacao';
import { JanelaEfetivarVenda } from './JanelaEfetivarVenda';
import { TabelaNegociacoes } from './TabelaNegociacoes';
import {
  contagemDaAba,
  ETAPAS,
  escreverFiltroNegociacoes,
  exigeConfirmacao,
  formaSugerida,
  lerFiltroNegociacoes,
  normalizarNotaFiscal,
  proximaDocumentacao,
} from './regrasGestaoVendas';

// Nenhum teste chama a API: o cliente HTTP vira dublê e os hooks devolvem consultas prontas.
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

// O cargo da sessão de teste: a tela lê por usePermissoes(), que depende do contexto de autenticação.
const sessao = vi.hoisted(() => ({ cargo: 'VENDEDOR' as CargoFuncionario | null }));
vi.mock('@/routes/autenticacao/usePermissoes', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/routes/autenticacao/usePermissoes')>();
  return {
    ...original,
    usePermissoes: () => ({ ...original.calcularPermissoes(null), cargo: sessao.cargo }),
  };
});

const FOTO_CAPA = {
  url: 'https://arquivo.test/capa.jpg',
  urlMiniatura: 'https://arquivo.test/capa-mini.jpg',
  expiraEm: '2026-11-30T12:00:00Z',
};

const ERRO_FOTO = 'Não foi possível carregar as fotos agora. Tente novamente em instantes.';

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
    fotoCapa: null,
    erroFotoCapa: null,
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

/** Texto puro de um trecho de HTML (sem as tags), para conferir a frase do resumo como o leitor a lê. */
function textoDe(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function consulta<T>(parcial: Record<string, unknown>): T {
  return { data: undefined, error: null, isPending: false, isError: false, isFetching: false, isPlaceholderData: false, refetch: vi.fn(), ...parcial } as unknown as T;
}

/** Opções da tela: o resumo (padrão: os totais de RESUMO), e a sessão sem o nome da locadora. */
interface OpcoesRenderizar {
  resumo?: Record<string, unknown>;
  semNomeLocadora?: boolean;
}

function renderizar(lista: Record<string, unknown>, rota = '/back-office/vendas', opcoes: OpcoesRenderizar = {}): string {
  vi.mocked(useNegociacoes).mockReturnValue(consulta(lista));
  vi.mocked(useResumoNegociacoes).mockReturnValue(consulta(opcoes.resumo ?? { data: RESUMO }));
  vi.mocked(useEfetivarVenda).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useEfetivarVenda>);
  vi.mocked(useAlterarDocumentacaoVenda).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useAlterarDocumentacaoVenda>);
  // A página lê a sessão por useAutenticacao() (nome da locadora): o Provider entra aqui, como em EquipePagina.test.
  const autenticacao: AutenticacaoContextoValor = {
    usuario: {
      nome: 'Marina Costa',
      perfil: 'funcionario',
      cargo: sessao.cargo ?? undefined,
      ...(opcoes.semNomeLocadora ? {} : { empresaNomeFantasia: 'Rota Sul Locadora' }),
    },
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

function pagina(itens: Negociacao[], total = itens.length, tamanhoPagina = 20) {
  return { itens, total, pagina: 1, tamanhoPagina };
}

/** Primeiro botão com o rótulo de acessibilidade "Fechar" (o X do diálogo). */
function botaoFechar(html: string): string {
  return html.match(/<button[^>]*aria-label="Fechar"[^>]*>/)?.[0] ?? '';
}

beforeEach(() => {
  vi.mocked(useNegociacoes).mockReset();
  sessao.cargo = 'VENDEDOR';
});

describe('GestaoVendasPagina (P6-FE-03; redesign com o protótipo BoVendas)', () => {
  it('cabeçalho com o título "Vendas" em h1, sem trilha, e a frase de resumo com os totais do servidor', () => {
    const html = renderizar({ data: pagina([]) });

    expect(html).toMatch(/<h1[^>]*>Vendas<\/h1>/);
    expect(html).not.toContain('aria-current="page"');
    expect(textoDe(html)).toContain(
      '28 negociações em aberto, com R$ 2.450.000,00 em pipeline. 8 estão com documentação em andamento e 46 vendas foram efetivadas no mês.',
    );
  });

  it('a tabela tem as colunas do protótipo, inclusive "Data da proposta" e "Ações" visível', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html).toContain('>Veículo e detalhes</span>');
    expect(html).toContain('>Valor e condições</span>');
    expect(html).toContain('>Etapa da documentação</span>');
    expect(html).toContain('>Data da proposta</span>');
    expect(html).toMatch(/<span[^>]*>28\/11\/2026<\/span><span[^>]*>10:00<\/span>/);
    expect(html).toContain('>Ações</span>');
  });

  it('a linha da proposta mostra veículo, cliente com CPF mascarado, valor, parcelas e o botão de efetivar', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('BRA2E11');
    expect(html).toContain('2023/2024, Preto');
    expect(html).toContain('CPF: 234.***.***-89');
    expect(html).toContain('R$ 104.500,00');
    expect(html).toContain('Entrada R$ 31.350,00');
    expect(html).toContain('48x de R$ 1.523,95');
    expect(html).toContain('Aguardando venda');
    expect(html).toContain(APOIO_ETAPA.PROPOSTA_ENVIADA);
    expect(html).toContain('Efetivar venda');
  });

  it('a placa sai formatada pelo formatarPlaca (placa antiga ganha o hífen)', () => {
    const html = renderizar({ data: pagina([negociacao(1, { placaVeiculo: 'ABC1234' })]) });

    expect(html).toContain('ABC-1234');
    expect(html).not.toContain('ABC1234');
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
    expect(html).toContain(APOIO_ETAPA.DOCUMENTACAO_PENDENTE);
    expect(html).toContain('Iniciar transferência');
    expect(html).toContain('Concluir transferência');
    expect(html).toContain(APOIO_ETAPA.CONCLUIDA);
    expect(html).not.toContain('Efetivar venda</button>');
  });

  it('a foto de capa aparece como miniatura; sem foto, o ícone de carro; com erro, o texto do servidor', () => {
    const comFoto = renderizar({ data: pagina([negociacao(1, { fotoCapa: FOTO_CAPA })]) });
    const semFoto = renderizar({ data: pagina([negociacao(1)]) });
    const comErro = renderizar({ data: pagina([negociacao(1, { erroFotoCapa: ERRO_FOTO })]) });

    expect(comFoto).toContain('src="https://arquivo.test/capa-mini.jpg"');
    expect(semFoto).not.toContain('src="https://arquivo.test/');
    expect(semFoto).toContain('directions_car');
    expect(comErro).toContain(ERRO_FOTO);
    expect(comErro).not.toContain('src="https://arquivo.test/');
  });

  it('a miniatura compacta não repete a faixa de erro (o texto fica na linha)', () => {
    const html = renderToStaticMarkup(
      <FotoCapaVeiculoVenda veiculo={negociacao(1, { erroFotoCapa: ERRO_FOTO })} compacta className="h-12 w-16" />,
    );

    expect(html).not.toContain(ERRO_FOTO);
  });

  it('VENDEDOR e ADMINISTRADOR veem os botões de ação; FINANCEIRO vê a lista sem nenhum botão de ação', () => {
    const linhas = [negociacao(1), negociacao(2, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 5, statusDocumentacao: 'PENDENTE' })];

    sessao.cargo = 'VENDEDOR';
    const vendedor = renderizar({ data: pagina(linhas) });
    sessao.cargo = 'ADMINISTRADOR';
    const administrador = renderizar({ data: pagina(linhas) });
    sessao.cargo = 'FINANCEIRO';
    const financeiro = renderizar({ data: pagina(linhas) });

    expect(vendedor).toContain('Efetivar venda');
    expect(vendedor).toContain('Iniciar transferência');
    expect(administrador).toContain('Efetivar venda');
    expect(administrador).toContain('Iniciar transferência');
    expect(financeiro).toContain('Jeep Renegade Longitude');
    expect(financeiro).toContain(APOIO_ETAPA.DOCUMENTACAO_PENDENTE);
    expect(financeiro).not.toContain('Efetivar venda');
    expect(financeiro).not.toContain('Iniciar transferência');
  });

  it('a coluna "Ações" some para FINANCEIRO (cabeçalho e células) e fica para VENDEDOR e ADMINISTRADOR (M1)', () => {
    const linhas = [negociacao(1), negociacao(2, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 5, statusDocumentacao: 'PENDENTE' })];

    sessao.cargo = 'FINANCEIRO';
    const financeiro = renderizar({ data: pagina(linhas) });
    sessao.cargo = 'VENDEDOR';
    const vendedor = renderizar({ data: pagina(linhas) });
    sessao.cargo = 'ADMINISTRADOR';
    const administrador = renderizar({ data: pagina(linhas) });

    expect(financeiro).not.toContain('>Ações</span>');
    expect(financeiro).toContain('>Data da proposta</span>');
    expect(vendedor).toContain('>Ações</span>');
    expect(administrador).toContain('>Ações</span>');
  });

  it('a célula do veículo: miniatura de 72 por 50 px, nome em uma linha com truncate e placa com ano e cor na mesma linha', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html).toMatch(/class="[^"]*\bmax-w-60\b[^"]*\btruncate\b[^"]*"[^>]*>Jeep Renegade Longitude</);
    const linhaPlaca = html.indexOf('flex flex-wrap items-center gap-2 text-corpo-denso text-texto-secundario');
    expect(linhaPlaca).toBeGreaterThan(-1);
    expect(html.indexOf('BRA2E11', linhaPlaca)).toBeGreaterThan(linhaPlaca);
    expect(html).toMatch(/class="(?=[^"]*\bw-\[72px\])(?=[^"]*\bh-\[50px\])/);
  });

  it('Data da proposta em duas linhas: a data em cima e a hora embaixo, em elementos separados', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html).toMatch(/<span[^>]*>28\/11\/2026<\/span><span[^>]*>10:00<\/span>/);
  });

  it('cartão do celular: o rótulo "Data da proposta", a data e a hora aparecem (F4)', () => {
    const html = renderToStaticMarkup(
      <TabelaNegociacoes itens={[negociacao(1)]} carregando={false} vazio={null} avancandoVenda={null} podeOperar={false} podeEditarVeiculo={false} aoEfetivar={vi.fn()} aoAvancarDocumentacao={vi.fn()} aoEscolherItemMenu={vi.fn()} />,
    );
    // Os cartões são a lista da tela; a tabela também tem "Data da proposta", então o trecho vem só da lista.
    const inicioCartoes = html.indexOf('<ul ');
    const cartoes = inicioCartoes >= 0 ? html.slice(inicioCartoes) : '';

    expect(inicioCartoes).toBeGreaterThanOrEqual(0);
    expect(cartoes).toContain('Data da proposta');
    expect(cartoes).toMatch(/<span[^>]*>28\/11\/2026<\/span><span[^>]*>10:00<\/span>/);
  });

  it('lê a etapa, a página e as linhas do endereço, marca a aba da etapa e mostra "Linhas por página" com o texto da paginação', () => {
    const html = renderizar({ data: pagina([negociacao(1)], 45, 10) }, '/back-office/vendas?etapa=EM_TRANSFERENCIA&pagina=2&linhas=10');

    expect(filtroPedido()).toEqual({ pagina: 2, tamanhoPagina: 10, etapa: 'EM_TRANSFERENCIA' });
    expect(html).toMatch(new RegExp(`aria-pressed="true"[^>]*>${ROTULO_ABA_ETAPA.EM_TRANSFERENCIA}</button>`));
    expect(html).toMatch(/aria-pressed="false"[^>]*>Todas<\/button>/);
    expect(html).toContain('Linhas por página:');
    expect(textoDe(html)).toContain('Exibindo 1 a 10 de 45 negociações');
  });

  it('o seletor de linhas por página não remove o foco: sem outline-none, a regra global de foco (3 px) vale', () => {
    const html = renderizar({ data: pagina([negociacao(1)], 45, 10) }, '/back-office/vendas?pagina=1&linhas=10');
    const seletor = html.match(/<select[^>]*>/)?.[0] ?? '';

    expect(seletor).toContain('h-11');
    expect(seletor).not.toContain('outline-none');
    expect(seletor).not.toContain('outline-2');
  });

  it('as abas por etapa trazem as quatro etapas do processo, com "Todas" na frente', () => {
    const html = renderizar({ data: pagina([]) });

    expect(html).toContain('Filtrar por etapa');
    for (const etapa of ETAPAS) expect(html).toContain(`>${ROTULO_ABA_ETAPA[etapa]}</button>`);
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

  it('o filtro de etapa não traz data-testid no código de produção', () => {
    const html = renderizar({ data: pagina([]) });

    expect(html).not.toContain('data-testid');
  });
});

/** Resumo com as cinco contagens das abas (o contrato venda.contract.json, bloco redesign_v2_2026_12_11). */
const COM_CONTAGENS: ResumoNegociacoes = {
  ...RESUMO,
  quantidadeTodas: 15,
  quantidadePropostaEnviada: 4,
  quantidadeDocumentacaoPendente: 3,
  quantidadeEmTransferencia: 2,
  quantidadeConcluida: 6,
};

/** Só o grupo de abas da página (o primeiro fieldset da tela). */
function abasDe(html: string): string {
  return html.match(/<fieldset[^>]*>[\s\S]*?<\/fieldset>/)?.[0] ?? '';
}

describe('contagens nas abas (ligação ao resumo)', () => {
  it('cada aba mostra a contagem do resumo entre parênteses', () => {
    const abas = abasDe(renderizar({ data: pagina([]) }, '/back-office/vendas', { resumo: { data: COM_CONTAGENS } }));

    expect(abas).toContain('>Todas (15)</button>');
    expect(abas).toContain(`>${ROTULO_ABA_ETAPA.PROPOSTA_ENVIADA} (4)</button>`);
    expect(abas).toContain(`>${ROTULO_ABA_ETAPA.DOCUMENTACAO_PENDENTE} (3)</button>`);
    expect(abas).toContain(`>${ROTULO_ABA_ETAPA.EM_TRANSFERENCIA} (2)</button>`);
    expect(abas).toContain(`>${ROTULO_ABA_ETAPA.CONCLUIDA} (6)</button>`);
  });

  it('zero aparece como (0) quando o campo veio com 0', () => {
    const resumo = { ...COM_CONTAGENS, quantidadeDocumentacaoPendente: 0 };
    const abas = abasDe(renderizar({ data: pagina([]) }, '/back-office/vendas', { resumo: { data: resumo } }));

    expect(abas).toContain(`>${ROTULO_ABA_ETAPA.DOCUMENTACAO_PENDENTE} (0)</button>`);
  });

  it('campo ausente (API antiga): a aba mostra só o nome, sem parênteses', () => {
    const abas = abasDe(renderizar({ data: pagina([]) }));

    expect(abas).toContain('>Todas</button>');
    expect(abas).toContain(`>${ROTULO_ABA_ETAPA.CONCLUIDA}</button>`);
    expect(abas).not.toMatch(/\(\d+\)/);
  });

  it('carregando e erro do resumo: a aba mostra só o nome', () => {
    const carregando = renderizar({ data: pagina([]) }, '/back-office/vendas', { resumo: { isPending: true } });
    const erro = renderizar({ data: pagina([]) }, '/back-office/vendas', {
      resumo: { isError: true, error: new ErroApi({ status: 0, mensagem: 'Sem conexão.' }) },
    });

    for (const html of [carregando, erro]) {
      expect(abasDe(html)).toContain('>Todas</button>');
      expect(abasDe(html)).not.toMatch(/\(\d+\)/);
    }
  });

  it('trocar de aba não muda as contagens, e a aba ativa segue marcada', () => {
    const todas = renderizar({ data: pagina([]) }, '/back-office/vendas', { resumo: { data: COM_CONTAGENS } });
    const concluida = renderizar({ data: pagina([]) }, '/back-office/vendas?etapa=CONCLUIDA', { resumo: { data: COM_CONTAGENS } });

    expect(abasDe(todas)).toContain('>Todas (15)</button>');
    expect(abasDe(concluida)).toContain('>Todas (15)</button>');
    expect(abasDe(concluida)).toContain(`>${ROTULO_ABA_ETAPA.CONCLUIDA} (6)</button>`);
    expect(abasDe(concluida)).toMatch(new RegExp(`aria-pressed="true"[^>]*>${ROTULO_ABA_ETAPA.CONCLUIDA} \\(6\\)</button>`));
  });
});

describe('contagemDaAba e textoAbaComContagem', () => {
  it('cada aba lê o campo do seu filtro; Todas lê quantidadeTodas', () => {
    expect(contagemDaAba(COM_CONTAGENS, '')).toBe(15);
    expect(contagemDaAba(COM_CONTAGENS, 'PROPOSTA_ENVIADA')).toBe(4);
    expect(contagemDaAba(COM_CONTAGENS, 'DOCUMENTACAO_PENDENTE')).toBe(3);
    expect(contagemDaAba(COM_CONTAGENS, 'EM_TRANSFERENCIA')).toBe(2);
    expect(contagemDaAba(COM_CONTAGENS, 'CONCLUIDA')).toBe(6);
  });

  it('sem resumo ou sem o campo devolve undefined; zero devolve 0', () => {
    expect(contagemDaAba(undefined, '')).toBeUndefined();
    expect(contagemDaAba(RESUMO, 'CONCLUIDA')).toBeUndefined();
    expect(contagemDaAba({ ...RESUMO, quantidadeConcluida: 0 }, 'CONCLUIDA')).toBe(0);
  });

  it('textoAbaComContagem põe (N) só quando há número', () => {
    expect(textoAbaComContagem('Todas', 7)).toBe('Todas (7)');
    expect(textoAbaComContagem('Todas', 0)).toBe('Todas (0)');
    expect(textoAbaComContagem('Todas', undefined)).toBe('Todas');
  });

  it('textoAbaComContagem usa o milhar do pt-BR (1.234, não 1234)', () => {
    expect(textoAbaComContagem('Todas', 1234)).toBe('Todas (1.234)');
  });
});

describe('ajustes da gestão de vendas (T5, A1, A2, A3, D6)', () => {
  it('linha de servidor antigo, sem as chaves fotoCapa e erroFotoCapa, não quebra e mostra o ícone de carro (T5)', () => {
    const antiga = negociacao(1) as unknown as Record<string, unknown>;
    delete antiga.fotoCapa;
    delete antiga.erroFotoCapa;

    const html = renderizar({ data: pagina([antiga as unknown as Negociacao]) });

    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('directions_car');
  });

  it('a janela de efetivar marca a forma sugerida (T5): à vista para 1 parcela, financiamento para mais de uma', () => {
    const avista = renderToStaticMarkup(
      <JanelaEfetivarVenda negociacao={negociacao(1, { numeroParcelas: 1 })} enviando={false} erro={null} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />,
    );
    const parcelado = renderToStaticMarkup(
      <JanelaEfetivarVenda negociacao={negociacao(1, { numeroParcelas: 48 })} enviando={false} erro={null} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />,
    );

    expect(avista).toMatch(/<option value="A_VISTA" selected="">/);
    expect(parcelado).toMatch(/<option value="FINANCIAMENTO" selected="">/);
  });

  it('os botões da linha têm nome acessível com o veículo e o cliente (A1): efetivar e iniciar transferência', () => {
    const html = renderizar({
      data: pagina([negociacao(1), negociacao(2, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 5, statusDocumentacao: 'PENDENTE' })]),
    });

    expect(html).toContain('aria-label="Efetivar venda: Jeep Renegade Longitude, João Pereira"');
    expect(html).toContain('aria-label="Iniciar transferência: Jeep Renegade Longitude, João Pereira"');
  });

  it('a miniatura da tabela é decorativa (alt vazio, A2); a foto fora da tabela mantém o nome do veículo', () => {
    const tabela = renderizar({ data: pagina([negociacao(1, { fotoCapa: FOTO_CAPA })]) });
    const proposta = renderToStaticMarkup(<FotoCapaVeiculoVenda veiculo={negociacao(1, { fotoCapa: FOTO_CAPA })} />);

    expect(tabela).toMatch(/<img[^>]*src="https:\/\/arquivo\.test\/capa-mini\.jpg"[^>]*alt=""/);
    expect(proposta).toContain('alt="Jeep Renegade Longitude"');
  });

  it('no erro do resumo, o aviso aparece uma vez com role="alert" e sem os totais (A3)', () => {
    const html = renderToStaticMarkup(<ResumoVendas resumo={undefined} carregando={false} erro />);

    expect(html.match(/role="alert"/g)?.length).toBe(1);
    expect(html).toContain(GESTAO_VENDAS_ERRO_RESUMO);
    expect(html).not.toContain('em aberto');
  });

  it('a forma de pagamento aparece como texto na linha, sem ícone (o protótipo não tem ícone ali)', () => {
    const html = renderizar({
      data: pagina([
        negociacao(2, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 5, formaPagamento: 'A_VISTA', statusDocumentacao: 'PENDENTE' }),
        negociacao(3, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 6, formaPagamento: 'FINANCIAMENTO', statusDocumentacao: 'PENDENTE' }),
      ]),
    });

    expect(html).toMatch(/whitespace-nowrap text-apoio-leitura text-preto">À vista</);
    expect(html).toMatch(/whitespace-nowrap text-apoio-leitura text-preto">Financiamento</);
    expect(html).not.toContain('>bolt<');
    expect(html).not.toContain('>account_balance<');
  });
});

describe('IndicadorEtapas (barra de quatro segmentos do protótipo)', () => {
  it.each(ETAPAS.map((etapa) => [etapa]))('%s: a barra é uma imagem com "Etapa N de 4", e a linha não quebra (sem flex-wrap)', (etapa) => {
    const html = renderToStaticMarkup(<IndicadorEtapas etapa={etapa} />);

    expect(html).not.toContain('flex-wrap');
    expect(html).toContain(`aria-label="Etapa ${ETAPAS.indexOf(etapa) + 1} de 4"`);
    expect(html.match(/<i /g)?.length).toBe(4);
  });

  it.each(ETAPAS.map((etapa) => [etapa]))('%s: mostra a frase de apoio desta etapa e nenhuma das outras', (etapa) => {
    const html = renderToStaticMarkup(<IndicadorEtapas etapa={etapa} />);

    expect(html).toContain(APOIO_ETAPA[etapa]);
    ETAPAS.filter((outra) => outra !== etapa).forEach((outra) => expect(html).not.toContain(APOIO_ETAPA[outra]));
  });

  it('a linha da tabela usa o indicador: cada etapa aparece com a sua frase de apoio', () => {
    const html = renderizar({
      data: pagina([
        negociacao(1),
        negociacao(2, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 5, statusDocumentacao: 'PENDENTE' }),
        negociacao(3, { etapa: 'EM_TRANSFERENCIA', idVenda: 6, statusDocumentacao: 'EM_TRANSFERENCIA' }),
        negociacao(4, { etapa: 'CONCLUIDA', idVenda: 7, statusDocumentacao: 'CONCLUIDA' }),
      ]),
    });

    expect(html).toContain(APOIO_ETAPA.PROPOSTA_ENVIADA);
    expect(html).toContain(APOIO_ETAPA.DOCUMENTACAO_PENDENTE);
    expect(html).toContain(APOIO_ETAPA.EM_TRANSFERENCIA);
    expect(html).toContain(APOIO_ETAPA.CONCLUIDA);
  });
});

describe('ResumoVendas (frase de resumo no topo)', () => {
  it('com erro e sem totais, mostra o aviso de erro e não só um traço', () => {
    const html = renderToStaticMarkup(<ResumoVendas resumo={undefined} carregando={false} erro />);

    expect(html).toContain(GESTAO_VENDAS_ERRO_RESUMO);
    expect(html).toContain('role="alert"');
  });

  it('sem erro, a frase traz os totais e o singular quando só há um', () => {
    const html = renderToStaticMarkup(<ResumoVendas resumo={{ ...RESUMO, propostasEmAberto: 1, emTransferencia: 1, vendasNoMes: 1 }} carregando={false} erro={false} />);

    expect(textoDe(html)).toBe(
      '1 negociação em aberto, com R$ 2.450.000,00 em pipeline. 1 está com documentação em andamento e 1 venda foi efetivada no mês.',
    );
    expect(html).not.toContain('role="alert"');
  });

  it('carregando e sem número, a frase não aparece (só o esqueleto)', () => {
    const html = renderToStaticMarkup(<ResumoVendas resumo={undefined} carregando erro={false} />);

    expect(html).not.toContain('em aberto');
    expect(html).not.toContain('role="alert"');
  });

  it('com erro e sem número, a frase não aparece (só o aviso de erro)', () => {
    const html = renderToStaticMarkup(<ResumoVendas resumo={undefined} carregando={false} erro />);

    expect(html).not.toContain('em pipeline');
    expect(html).toContain(GESTAO_VENDAS_ERRO_RESUMO);
  });
});

describe('ConfirmarConclusaoTransferencia (decisão M6)', () => {
  it('pede confirmação com o texto de conclusão definitiva e o veículo', () => {
    const html = renderToStaticMarkup(
      <ConfirmarConclusaoTransferencia negociacao={negociacao(5, { placaVeiculo: 'ABC1234' })} enviando={false} erro={null} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />,
    );

    expect(html).toContain('Concluir transferência');
    expect(html).toContain(GESTAO_VENDAS_CONCLUSAO_DESCRICAO);
    expect(html).toContain('ABC-1234');
    expect(html).toContain('Cancelar');
  });

  it('com a janela fechada, não aparece nada', () => {
    const html = renderToStaticMarkup(<ConfirmarConclusaoTransferencia negociacao={null} enviando={false} erro={null} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />);

    expect(html).toBe('');
  });

  it('enquanto envia, o X fica desligado; o erro aparece dentro dela', () => {
    const html = renderToStaticMarkup(
      <ConfirmarConclusaoTransferencia
        negociacao={negociacao(5)}
        enviando
        erro={new ErroApi({ status: 409, mensagem: 'O estágio da documentação só avança um passo por vez.' })}
        aoConfirmar={vi.fn()}
        aoFechar={vi.fn()}
      />,
    );

    expect(botaoFechar(html)).toContain('disabled=""');
    expect(html).toContain('role="alert"');
    expect(html).toContain('só avança um passo por vez');
  });
});

describe('JanelaEfetivarVenda', () => {
  function abrir(n: Negociacao, erro: unknown = null, enviando = false): string {
    return renderToStaticMarkup(<JanelaEfetivarVenda negociacao={n} enviando={enviando} erro={erro} aoConfirmar={vi.fn()} aoFechar={vi.fn()} />);
  }

  it('mostra o resumo da proposta com os rótulos do protótipo e as três formas de pagamento', () => {
    const html = abrir(negociacao(1));

    expect(html).toContain('>Veículo<');
    expect(html).toContain('>Cliente<');
    expect(html).toContain('>Valor<');
    expect(html).toContain('>Proposta<');
    expect(html).toContain('João Pereira');
    expect(html).toContain('R$ 104.500,00');
    expect(html).toContain('>À vista<');
    expect(html).toContain('>Financiamento<');
    expect(html).toContain('>Consórcio<');
    expect(html).toContain('Número da nota fiscal (opcional)');
    expect(html).toContain('Confirmar venda');
  });

  it('mostra o 409 do servidor (RP-11) num alerta', () => {
    const html = abrir(negociacao(1), new ErroApi({ status: 409, mensagem: 'Veículo com locação em andamento não pode ser vendido (RP-11).' }));

    expect(html).toContain('role="alert"');
    expect(html).toContain('(RP-11)');
  });

  it('enquanto envia, o X sai desligado (o Esc e o fundo são cobertos pela função de decisão do Modal)', () => {
    expect(botaoFechar(abrir(negociacao(1), null, true))).toContain('disabled=""');
    expect(botaoFechar(abrir(negociacao(1)))).not.toContain('disabled=""');
  });
});

describe('esquema da janela Efetivar venda (F4, Zod)', () => {
  const esquema = criarEsquemaEfetivacao();

  it('aceita a forma escolhida e a nota aparada', () => {
    const resultado = esquema.safeParse({ formaPagamento: 'A_VISTA', numeroNotaFiscal: '  NF-1  ' });

    expect(resultado.success).toBe(true);
    if (resultado.success) expect(resultado.data.numeroNotaFiscal).toBe('NF-1');
  });

  it('nota com mais de 20 caracteres: erro com o texto do limite', () => {
    const resultado = esquema.safeParse({ formaPagamento: 'FINANCIAMENTO', numeroNotaFiscal: '1'.repeat(21) });

    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues[0]?.message).toBe(GESTAO_VENDAS_ERRO_NOTA);
  });

  it('nota com exatamente 20 caracteres e nota vazia passam', () => {
    expect(esquema.safeParse({ formaPagamento: 'CONSORCIO', numeroNotaFiscal: '1'.repeat(20) }).success).toBe(true);
    expect(esquema.safeParse({ formaPagamento: 'CONSORCIO', numeroNotaFiscal: '' }).success).toBe(true);
  });

  it('forma fora das três: erro com o texto da forma', () => {
    const resultado = esquema.safeParse({ formaPagamento: 'BOLETO', numeroNotaFiscal: '' });

    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues[0]?.message).toBe(GESTAO_VENDAS_ERRO_FORMA);
    expect(ehFormaPagamento('BOLETO')).toBe(false);
    expect(ehFormaPagamento('CONSORCIO')).toBe(true);
  });
});

describe('permissões da tela 17 (decisão M1)', () => {
  it('ver: VENDEDOR, ADMINISTRADOR e FINANCEIRO; operar: só VENDEDOR e ADMINISTRADOR', () => {
    expect([...CARGOS_VER_VENDAS].sort()).toEqual(['ADMINISTRADOR', 'FINANCEIRO', 'VENDEDOR']);
    expect([...CARGOS_OPERAR_VENDAS].sort()).toEqual(['ADMINISTRADOR', 'VENDEDOR']);
  });

  it('podeOperarVendas: só VENDEDOR e ADMINISTRADOR; sem cargo, nunca', () => {
    expect(podeOperarVendas('VENDEDOR')).toBe(true);
    expect(podeOperarVendas('ADMINISTRADOR')).toBe(true);
    expect(podeOperarVendas('FINANCEIRO')).toBe(false);
    expect(podeOperarVendas('ATENDENTE')).toBe(false);
    expect(podeOperarVendas('GESTOR_FROTA')).toBe(false);
    expect(podeOperarVendas('ADMINISTRATIVO')).toBe(false);
    expect(podeOperarVendas(null)).toBe(false);
  });
});

describe('regras da gestão de vendas', () => {
  it('a documentação avança um passo e para na concluída', () => {
    expect(proximaDocumentacao('PENDENTE')).toBe('EM_TRANSFERENCIA');
    expect(proximaDocumentacao('EM_TRANSFERENCIA')).toBe('CONCLUIDA');
    expect(proximaDocumentacao('CONCLUIDA')).toBeNull();
  });

  it('só concluir pede confirmação', () => {
    expect(exigeConfirmacao('CONCLUIDA')).toBe(true);
    expect(exigeConfirmacao('EM_TRANSFERENCIA')).toBe(false);
  });

  it('data da proposta (R1): sai do instante ISO, não do texto do servidor', () => {
    const html = renderToStaticMarkup(
      <TabelaNegociacoes itens={[negociacao(1, { dataPropostaStr: 'texto antigo qualquer' })]} carregando={false} vazio={null} avancandoVenda={null} podeOperar={false} podeEditarVeiculo={false} aoEfetivar={vi.fn()} aoAvancarDocumentacao={vi.fn()} aoEscolherItemMenu={vi.fn()} />,
    );

    expect(html).toMatch(/<span[^>]*>28\/11\/2026<\/span><span[^>]*>10:00<\/span>/);
    expect(html).not.toContain('texto antigo qualquer');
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

describe('selo do trimestre (N3)', () => {
  afterEach(() => vi.useRealTimers());

  it('com a data do navegador em novembro, mostra "Q4 Operacional" fora do título', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 30));
    const html = renderizar({ data: pagina([]) });

    expect(html).toContain('Q4 Operacional');
    expect(html).toMatch(/class="[^"]*\btext-corpo-denso\b[^"]*"[^>]*>Q4 Operacional</);
    expect(html).toMatch(/<h1[^>]*>Vendas<\/h1>/);
    expect(html).not.toMatch(/<h1[^>]*>[^<]*Q4/);
  });

  it('com a data em maio, o selo é "Q2 Operacional"', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 4, 10));

    expect(renderizar({ data: pagina([]) })).toContain('Q2 Operacional');
  });
});

describe('frase de apoio por estágio (N1)', () => {
  it('a frase aparece na tabela e no cartão do celular: uma vez em cada lista', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html.split(APOIO_ETAPA.PROPOSTA_ENVIADA).length - 1).toBe(2);
  });

  it('os textos das frases de apoio são os aprovados pelo protótipo', () => {
    expect(APOIO_ETAPA).toEqual({
      PROPOSTA_ENVIADA: 'Proposta enviada',
      DOCUMENTACAO_PENDENTE: 'Aguardando emissão ATPV-e',
      EM_TRANSFERENCIA: 'Em cartório / Detran',
      CONCLUIDA: 'Transferência concluída',
    });
  });
});

describe('rodapé: estoque comercial (N5)', () => {
  const RESUMO_COM_ESTOQUE = (veiculosAVenda: number) => ({ data: { ...RESUMO, veiculosAVenda } });
  const COM_UMA_LINHA = { data: pagina([negociacao(1)]) };

  it('com 1 unidade: o rótulo com o nome da locadora e o texto no singular', () => {
    const html = renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: RESUMO_COM_ESTOQUE(1) });

    expect(html).toContain('Status Rota Sul Locadora:');
    expect(html).toContain('1 unidade em estoque comercial');
    expect(html).not.toContain('1 unidades');
  });

  it('com várias, com zero e com milhar: o número sai formatado no plural', () => {
    expect(renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: RESUMO_COM_ESTOQUE(12) })).toContain('12 unidades em estoque comercial');
    expect(renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: RESUMO_COM_ESTOQUE(0) })).toContain('0 unidades em estoque comercial');
    expect(renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: RESUMO_COM_ESTOQUE(1234) })).toContain('1.234 unidades em estoque comercial');
  });

  it('servidor antigo, sem o campo: o bloco não aparece', () => {
    const html = renderizar(COM_UMA_LINHA);

    expect(html).not.toContain('em estoque comercial');
    expect(html).not.toContain('Status Rota Sul Locadora:');
  });

  it('carregando pela primeira vez, ou com erro e sem dado: o bloco não aparece, nem com zero (AJ7)', () => {
    const carregando = renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: { isPending: true, data: undefined } });
    const erroSemDado = renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: { isError: true, data: undefined } });

    expect(carregando).not.toContain('em estoque comercial');
    expect(erroSemDado).not.toContain('em estoque comercial');
  });

  it('erro de atualização com dado antigo: o bloco continua com o número, como o resumo (AJ7)', () => {
    const html = renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: { isError: true, ...RESUMO_COM_ESTOQUE(4) } });

    expect(html).toContain('4 unidades em estoque comercial');
  });

  it('o rótulo e o valor têm o tamanho do texto "Exibindo" (corpo denso); o valor com números tabulares (AJ8)', () => {
    const html = renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: RESUMO_COM_ESTOQUE(2) });

    expect(html).toMatch(/class="[^"]*\btext-corpo-denso\b[^"]*"[^>]*>Status Rota Sul Locadora:</);
    expect(html).toMatch(/class="[^"]*\btext-corpo-denso\b[^"]*\btabular-nums\b[^"]*"[^>]*>2 unidades em estoque comercial</);
  });

  it('sem o nome da locadora na sessão, o rótulo é "Status do estoque:"', () => {
    const html = renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: RESUMO_COM_ESTOQUE(3), semNomeLocadora: true });

    expect(html).toContain('Status do estoque:');
    expect(html).toContain('3 unidades em estoque comercial');
  });

  it('o FINANCEIRO também vê o estoque (é leitura)', () => {
    sessao.cargo = 'FINANCEIRO';
    const html = renderizar(COM_UMA_LINHA, '/back-office/vendas', { resumo: RESUMO_COM_ESTOQUE(5) });

    expect(html).toContain('5 unidades em estoque comercial');
  });
});

describe('menu de três pontos por linha (N2)', () => {
  const ROTULO_DO_BOTAO = textoBotaoMenuLinha('Jeep', 'Renegade Longitude', 'João Pereira');

  it('VENDEDOR e ADMINISTRADOR: um botão na tabela e outro no cartão do celular, por linha', () => {
    for (const cargo of ['VENDEDOR', 'ADMINISTRADOR'] as const) {
      sessao.cargo = cargo;
      const html = renderizar({ data: pagina([negociacao(1)]) });

      expect(html.split(`aria-label="${ROTULO_DO_BOTAO}"`).length - 1).toBe(2);
      expect(html).toContain('aria-haspopup="menu"');
    }
  });

  it('o botão usa a dica "Mais ações", o ícone de 20 px e a caixa de 28 px do protótipo, dentro do próprio botão (AJ1, AJ4)', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });
    const botao = html.match(new RegExp(`<button[^>]*aria-label="${ROTULO_DO_BOTAO}"[^>]*>[\\s\\S]*?</button>`))?.[0] ?? '';

    expect(botao).toContain('title="Mais ações"');
    expect(botao).toContain('more_vert');
    expect(botao).toContain('font-size:20px');
    // Tabela: o gatilho no tamanho padrão do componente da frota (40 px).
    expect(botao).toMatch(/class="[^"]*\bh-10 w-10\b/);
    expect(botao).not.toMatch(/h-7 w-7/);
  });

  it('o botão de três pontos dos cartões do celular tem 44 px (o envoltório força o gatilho a h-11 w-11)', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });
    const cartoes = html.slice(html.indexOf('<ul '));
    const botaoCartao = cartoes.match(new RegExp(`<button[^>]*aria-label="${ROTULO_DO_BOTAO}"[^>]*>`))?.[0] ?? '';

    expect(botaoCartao).toContain('aria-haspopup="menu"');
    // React escapa o ">" do seletor como "&gt;" dentro do atributo.
    expect(cartoes).toMatch(/class="inline-flex \[&(?:amp;)?(?:&gt;|>)button\]:h-11 \[&(?:amp;)?(?:&gt;|>)button\]:w-11"/);
  });

  it('FINANCEIRO: nenhum botão de três pontos, nem na tabela nem no cartão', () => {
    sessao.cargo = 'FINANCEIRO';
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html).not.toContain(ROTULO_DO_BOTAO);
    expect(html).not.toContain('aria-haspopup="menu"');
  });
});

describe('janela de detalhes da negociação (N2): só leitura', () => {
  it('com a venda: mostra o título, a nota fiscal, a data da venda, o vendedor e a forma', () => {
    const venda = negociacao(2, {
      etapa: 'DOCUMENTACAO_PENDENTE',
      idVenda: 5,
      nomeVendedor: 'Marina Silveira',
      formaPagamento: 'FINANCIAMENTO',
      numeroNotaFiscal: 'NF-2026-17',
      statusDocumentacao: 'PENDENTE',
      dataVendaStr: '18/11/2026',
    });
    const html = renderToStaticMarkup(<JanelaDetalheNegociacao negociacao={venda} aoFechar={vi.fn()} />);

    expect(html).toContain(GESTAO_VENDAS_DETALHE_TITULO);
    expect(html).toContain('>Nota fiscal<');
    expect(html).toContain('NF-2026-17');
    expect(html).toContain('>Data da venda<');
    expect(html).toContain('18/11/2026');
    expect(html).toContain('Marina Silveira');
    expect(html).toContain('Financiamento');
    expect(html).toContain(ROTULO_ETAPA.DOCUMENTACAO_PENDENTE);
  });

  it('só proposta: os campos da venda mostram o valor ausente (—), e o resto vem da linha', () => {
    const html = renderToStaticMarkup(<JanelaDetalheNegociacao negociacao={negociacao(1)} aoFechar={vi.fn()} />);

    // Forma de pagamento, nota fiscal e data da venda são nulos: três "—". O vendedor sem nome mostra o texto da tabela (AJ9).
    expect(html.match(/<dd[^>]*>—<\/dd>/g)?.length).toBe(3);
    expect(html).toContain(GESTAO_VENDAS_SEM_VENDEDOR);
    expect(html).toContain('R$ 104.500,00');
    expect(html).toContain('234.***.***-89');
    expect(html).toContain(ROTULO_ETAPA.PROPOSTA_ENVIADA);
  });

  it('sem negociação, a janela não aparece', () => {
    const html = renderToStaticMarkup(<JanelaDetalheNegociacao negociacao={null} aoFechar={vi.fn()} />);

    expect(html).toBe('');
  });
});
