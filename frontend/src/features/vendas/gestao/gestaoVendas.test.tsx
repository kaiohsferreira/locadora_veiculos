import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AvisoProvider } from '@/components/ui';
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
  GESTAO_VENDAS_CONCLUSAO_DESCRICAO,
  GESTAO_VENDAS_ERRO_FORMA,
  GESTAO_VENDAS_ERRO_NOTA,
  GESTAO_VENDAS_ERRO_RESUMO,
  ROTULO_ETAPA,
} from '@/lib/mensagensGestaoVendas';
import { CartoesResumoVendas } from './CartoesResumoVendas';
import { ConfirmarConclusaoTransferencia } from './ConfirmarConclusaoTransferencia';
import { criarEsquemaEfetivacao, ehFormaPagamento } from './esquemaEfetivarVenda';
import { IndicadorEtapas } from './IndicadorEtapas';
import { JanelaEfetivarVenda } from './JanelaEfetivarVenda';
import { TabelaNegociacoes } from './TabelaNegociacoes';
import {
  ETAPAS,
  escreverFiltroNegociacoes,
  exigeConfirmacao,
  formaSugerida,
  indiceEtapa,
  lerFiltroNegociacoes,
  normalizarNotaFiscal,
  proximaDocumentacao,
  situacaoPasso,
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

function consulta<T>(parcial: Record<string, unknown>): T {
  return { data: undefined, error: null, isPending: false, isError: false, isFetching: false, isPlaceholderData: false, refetch: vi.fn(), ...parcial } as unknown as T;
}

function renderizar(lista: Record<string, unknown>, rota = '/back-office/vendas'): string {
  vi.mocked(useNegociacoes).mockReturnValue(consulta(lista));
  vi.mocked(useResumoNegociacoes).mockReturnValue(consulta({ data: RESUMO }));
  vi.mocked(useEfetivarVenda).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useEfetivarVenda>);
  vi.mocked(useAlterarDocumentacaoVenda).mockReturnValue({ mutate: vi.fn(), reset: vi.fn(), isPending: false, error: null } as unknown as ReturnType<typeof useAlterarDocumentacaoVenda>);
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[rota]}>
        <AvisoProvider>
          <GestaoVendasPagina />
        </AvisoProvider>
      </MemoryRouter>
    </QueryClientProvider>,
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

describe('GestaoVendasPagina (P6-FE-03, desenho 17)', () => {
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

  it('a tabela tem as colunas do desenho, inclusive "Data Proposta" e "Ações Operacionais" visível', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html).toContain('Veículo &amp; Detalhes');
    expect(html).toContain('Valor &amp; Condições');
    expect(html).toContain('Etapa da Documentação');
    expect(html).toContain('Data Proposta');
    expect(html).toMatch(/<span[^>]*>28\/11\/2026<\/span><span[^>]*>10:00<\/span>/);
    expect(html).toContain('Ações Operacionais');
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
    expect(html).toContain('Documentação pendente');
    expect(html).toContain('Iniciar transferência');
    expect(html).toContain('Concluir transferência');
    expect(html).toContain('Concluída');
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
    expect(financeiro).toContain('Documentação pendente');
    expect(financeiro).not.toContain('Efetivar venda');
    expect(financeiro).not.toContain('Iniciar transferência');
  });

  it('a coluna "Ações Operacionais" some para FINANCEIRO (cabeçalho e células) e fica para VENDEDOR e ADMINISTRADOR (M1)', () => {
    const linhas = [negociacao(1), negociacao(2, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 5, statusDocumentacao: 'PENDENTE' })];

    sessao.cargo = 'FINANCEIRO';
    const financeiro = renderizar({ data: pagina(linhas) });
    sessao.cargo = 'VENDEDOR';
    const vendedor = renderizar({ data: pagina(linhas) });
    sessao.cargo = 'ADMINISTRADOR';
    const administrador = renderizar({ data: pagina(linhas) });

    expect(financeiro).not.toContain('Ações Operacionais');
    expect(financeiro).toContain('Data Proposta');
    expect(vendedor).toContain('Ações Operacionais');
    expect(administrador).toContain('Ações Operacionais');
  });

  it('a célula do veículo: miniatura do desenho, nome em uma linha com truncate e placa com ano e cor na mesma linha', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    expect(html).toMatch(/class="[^"]*\bmax-w-60\b[^"]*\btruncate\b[^"]*"[^>]*>Jeep Renegade Longitude</);
    expect(html).toMatch(/class="[^"]*\bwhitespace-nowrap\b[^"]*"[^>]*>(?:(?!<\/span>).)*BRA2E11/s);
    expect(html).toMatch(/class="(?=[^"]*\bw-16\b)(?=[^"]*\bh-12\b)(?=[^"]*\brounded-lg\b)/);
    expect(html).not.toMatch(/class="[^"]*\bflex-wrap\b[^"]*"[^>]*>(?:(?!<\/span>).)*BRA2E11/s);
  });

  it('Data Proposta em duas linhas: a data em cima e a hora embaixo, em elementos separados', () => {
    const html = renderizar({ data: pagina([negociacao(1)]) });

    // Na tabela (desktop), a data e a hora são elementos separados. O cartão do celular mantém o texto corrido.
    expect(html).toMatch(/<span[^>]*>28\/11\/2026<\/span><span[^>]*>10:00<\/span>/);
  });

  it('cartão do celular: o rótulo "Data Proposta", a data e a hora aparecem (F4)', () => {
    const html = renderToStaticMarkup(
      <TabelaNegociacoes itens={[negociacao(1)]} carregando={false} vazio={null} avancandoVenda={null} podeOperar={false} aoEfetivar={vi.fn()} aoAvancarDocumentacao={vi.fn()} />,
    );
    // Os cartões são a lista com o rótulo da tabela; a tabela também tem "Data Proposta", então o trecho vem só da lista.
    const inicioCartoes = html.indexOf('<ul ');
    const cartoes = inicioCartoes >= 0 ? html.slice(inicioCartoes) : '';

    expect(inicioCartoes).toBeGreaterThanOrEqual(0);
    expect(cartoes).toContain('Data Proposta');
    expect(cartoes).toMatch(/<span[^>]*>28\/11\/2026<\/span><span[^>]*>10:00<\/span>/);
  });

  it('lê a etapa, a página e as linhas do endereço e mostra "Linhas por página" com o texto da paginação', () => {
    const html = renderizar({ data: pagina([negociacao(1)], 45, 10) }, '/back-office/vendas?etapa=EM_TRANSFERENCIA&pagina=2&linhas=10');

    expect(filtroPedido()).toEqual({ pagina: 2, tamanhoPagina: 10, etapa: 'EM_TRANSFERENCIA' });
    expect(html).toMatch(/<option value="EM_TRANSFERENCIA" selected="">Em transferência<\/option>/);
    expect(html).toContain('Etapa: Todas');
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

  it('o filtro de etapa não traz data-testid no código de produção', () => {
    const html = renderizar({ data: pagina([]) });

    expect(html).not.toContain('data-testid');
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

  it('no erro do resumo só o primeiro cartão anuncia (A3); os três cartões mostram o texto', () => {
    const html = renderToStaticMarkup(<CartoesResumoVendas resumo={undefined} carregando={false} erro />);

    expect(html.match(/role="alert"/g)?.length).toBe(1);
    expect(html.split(GESTAO_VENDAS_ERRO_RESUMO).length - 1).toBe(3);
  });

  it('o ícone da forma de pagamento segue a cor do desenho por forma (D6): à vista no navy, financiamento no laranja', () => {
    const html = renderizar({
      data: pagina([
        negociacao(2, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 5, formaPagamento: 'A_VISTA', statusDocumentacao: 'PENDENTE' }),
        negociacao(3, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 6, formaPagamento: 'FINANCIAMENTO', statusDocumentacao: 'PENDENTE' }),
      ]),
    });

    expect(html).toMatch(/class="[^"]*text-navy-profundo[^"]*"[^>]*>bolt</);
    expect(html).toMatch(/class="[^"]*text-orange-acao[^"]*"[^>]*>account_balance</);
  });
});

describe('IndicadorEtapas (4 passos do desenho, no lugar da etiqueta)', () => {
  it.each(ETAPAS.map((etapa) => [etapa]))('%s: o indicador fica numa linha só (sem quebra) e o rótulo não quebra', (etapa) => {
    const html = renderToStaticMarkup(<IndicadorEtapas etapa={etapa} />);

    expect(html).not.toContain('flex-wrap');
    expect(html).toMatch(new RegExp(`class="[^"]*whitespace-nowrap[^"]*"[^>]*>${ROTULO_ETAPA[etapa]}<`));
  });

  it.each(ETAPAS.map((etapa) => [etapa]))('%s: quatro passos e só o rótulo desta etapa aparece', (etapa) => {
    const html = renderToStaticMarkup(<IndicadorEtapas etapa={etapa} />);

    expect(html).toContain(ROTULO_ETAPA[etapa]);
    ETAPAS.filter((outra) => outra !== etapa).forEach((outra) => expect(html).not.toContain(ROTULO_ETAPA[outra]));
    expect(html.match(/rounded-full/g)?.length).toBe(4);
  });

  it('a linha da tabela usa o indicador: cada etapa aparece com o seu rótulo', () => {
    const html = renderizar({
      data: pagina([
        negociacao(1),
        negociacao(2, { etapa: 'DOCUMENTACAO_PENDENTE', idVenda: 5, statusDocumentacao: 'PENDENTE' }),
        negociacao(3, { etapa: 'EM_TRANSFERENCIA', idVenda: 6, statusDocumentacao: 'EM_TRANSFERENCIA' }),
        negociacao(4, { etapa: 'CONCLUIDA', idVenda: 7, statusDocumentacao: 'CONCLUIDA' }),
      ]),
    });

    expect(html).toContain('Proposta enviada');
    expect(html).toContain('Documentação pendente');
    expect(html).toContain('Em transferência');
    expect(html).toContain('Concluída');
  });
});

describe('CartoesResumoVendas', () => {
  it('com erro e sem totais, mostra o aviso de erro e não só um traço', () => {
    const html = renderToStaticMarkup(<CartoesResumoVendas resumo={undefined} carregando={false} erro />);

    expect(html).toContain(GESTAO_VENDAS_ERRO_RESUMO);
    expect(html).toContain('role="alert"');
  });

  it('sem erro, os totais aparecem', () => {
    const html = renderToStaticMarkup(<CartoesResumoVendas resumo={RESUMO} carregando={false} erro={false} />);

    expect(html).toContain('>28<');
    expect(html).not.toContain('role="alert"');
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

  it('mostra o resumo da proposta com os rótulos do desenho e as três formas de pagamento', () => {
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

  it('o indicador: a posição da etapa e a situação de cada passo', () => {
    expect(indiceEtapa('PROPOSTA_ENVIADA')).toBe(0);
    expect(indiceEtapa('CONCLUIDA')).toBe(3);
    expect(ETAPAS.map((_, indice) => situacaoPasso('EM_TRANSFERENCIA', indice))).toEqual(['feito', 'feito', 'atual', 'pendente']);
    expect(ETAPAS.map((_, indice) => situacaoPasso('CONCLUIDA', indice))).toEqual(['feito', 'feito', 'feito', 'concluido']);
    expect(ETAPAS.map((_, indice) => situacaoPasso('PROPOSTA_ENVIADA', indice))).toEqual(['atual', 'pendente', 'pendente', 'pendente']);
  });

  it('data da proposta (R1): sai do instante ISO, não do texto do servidor', () => {
    const html = renderToStaticMarkup(
      <TabelaNegociacoes itens={[negociacao(1, { dataPropostaStr: 'texto antigo qualquer' })]} carregando={false} vazio={null} avancandoVenda={null} podeOperar={false} aoEfetivar={vi.fn()} aoAvancarDocumentacao={vi.fn()} />,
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
