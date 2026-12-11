import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AvisoProvider } from '@/components/ui';
import { ErroApi, type Pagina } from '@/types/api';
import type { RespostaVisaoGeral } from '@/types/painel';
import type { VeiculoRetorno } from '@/types/veiculos';
import type { CategoriaVeiculo } from '@/types/categorias';
import type { CargoFuncionario } from '@/types/enums';
import { useAlterarStatusVeiculo } from '@/features/frota/hooks/useAlterarStatusVeiculo';
import { useCategorias } from '@/features/frota/hooks/useCategorias';
import { useListarVeiculos } from '@/features/frota/hooks/useListarVeiculos';
import { usePainelVisaoGeral } from '@/features/visao-geral/hooks/usePainelVisaoGeral';
import { EstadoVazioFrota } from '@/features/frota/componentes/EstadoVazioFrota';
import { PilulasStatusFrota } from '@/features/frota/componentes/PilulasStatusFrota';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { ProvedorFiltrosFrota } from '@/features/frota/listagem/ProvedorFiltrosFrota';
import PainelFrotaPagina from './PainelFrotaPagina';

// Nenhum teste chama a API: as consultas viram dublês, como nas telas de equipe e de visão geral.
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));
vi.mock('@/features/frota/hooks/useListarVeiculos', () => ({ useListarVeiculos: vi.fn() }));
vi.mock('@/features/frota/hooks/useCategorias', () => ({ useCategorias: vi.fn() }));
vi.mock('@/features/visao-geral/hooks/usePainelVisaoGeral', () => ({ usePainelVisaoGeral: vi.fn() }));
vi.mock('@/features/frota/hooks/useAlterarStatusVeiculo', () => ({ useAlterarStatusVeiculo: vi.fn() }));

type ConsultaListagem = ReturnType<typeof useListarVeiculos>;
type ConsultaPainel = ReturnType<typeof usePainelVisaoGeral>;
type ConsultaCategorias = ReturnType<typeof useCategorias>;
type TrocaStatus = ReturnType<typeof useAlterarStatusVeiculo>;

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

const LISTA: Pagina<VeiculoRetorno> = { itens: [VEICULO], total: 1, pagina: 1, tamanhoPagina: 10 };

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

function consultaListagem(parcial: Partial<ConsultaListagem>): ConsultaListagem {
  return {
    data: undefined,
    error: null,
    isPending: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    ...parcial,
  } as unknown as ConsultaListagem;
}

function consultaPainel(parcial: Partial<ConsultaPainel>): ConsultaPainel {
  return { data: PAINEL, isPending: false, isError: false, ...parcial } as unknown as ConsultaPainel;
}

/** Sessão de funcionário com o cargo dado (null = sessão sem cargo). */
function autenticacaoCom(cargo: CargoFuncionario | null): AutenticacaoContextoValor {
  return {
    usuario: { nome: 'Marina Costa', perfil: 'funcionario', cargo: cargo ?? undefined, empresaNomeFantasia: 'Rota Sul Locadora' },
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: () => true,
  };
}

function renderizar(
  listagem: Partial<ConsultaListagem>,
  painel: Partial<ConsultaPainel> = {},
  cargo: CargoFuncionario | null = 'GESTOR_FROTA',
  categorias: Partial<ConsultaCategorias> = {},
): string {
  vi.mocked(useListarVeiculos).mockReturnValue(consultaListagem(listagem));
  vi.mocked(usePainelVisaoGeral).mockReturnValue(consultaPainel(painel));
  vi.mocked(useCategorias).mockReturnValue({ data: CATEGORIAS, isPending: false, ...categorias } as unknown as ConsultaCategorias);
  vi.mocked(useAlterarStatusVeiculo).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
    variables: undefined,
  } as unknown as TrocaStatus);
  return renderToStaticMarkup(
    <AutenticacaoContexto.Provider value={autenticacaoCom(cargo)}>
      <AvisoProvider>
        <QueryClientProvider client={new QueryClient()}><MemoryRouter>
          <ProvedorFiltrosFrota>
            <PainelFrotaPagina />
          </ProvedorFiltrosFrota>
        </MemoryRouter></QueryClientProvider>
      </AvisoProvider>
    </AutenticacaoContexto.Provider>,
  );
}

describe('PainelFrotaPagina: cabeçalho e distribuição', () => {
  beforeEach(() => {
    vi.mocked(useListarVeiculos).mockReset();
    vi.mocked(usePainelVisaoGeral).mockReset();
    vi.mocked(useCategorias).mockReset();
  });

  it('título, descrição e botão de cadastro apontam para a rota de cadastro', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toContain('<h1');
    expect(marcado).toContain('Gestão de frota');
    expect(marcado).toContain('Controle geral de veículos, status operacional, manutenções e disponibilidade.');
    expect(marcado).toContain('href="/back-office/frota/veiculos/novo"');
    expect(marcado).toContain('Cadastrar novo veículo');
  });

  it('a barra da distribuição mostra as situações da frota com rótulo para leitor de tela', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toContain('Distribuição da frota por situação');
    expect(marcado).toContain('Locados em trânsito');
    expect(marcado).toContain('Oficina / revisão');
  });

  it('sem o resumo carregando, a barra da distribuição não aparece', () => {
    const marcado = renderizar({ data: LISTA }, { data: undefined, isPending: true });

    expect(marcado).not.toContain('Distribuição da frota por situação');
  });

  it('a tela não quebra com o resumo de um servidor antigo (sem veiculosNovosNoMes)', () => {
    const painelAntigo: RespostaVisaoGeral = { ...PAINEL };
    delete painelAntigo.veiculosNovosNoMes;
    const marcado = renderizar({ data: LISTA }, { data: painelAntigo });

    expect(marcado).toContain('Gestão de frota');
    expect(marcado).toContain('Fiat Argo Drive 1.0');
  });

  it('resumo com erro: aviso com Tentar novamente acima da tabela, e a tabela segue', () => {
    const marcado = renderizar({ data: LISTA }, { data: undefined, isPending: false, isError: true });

    expect(marcado).toContain('Não foi possível carregar o resumo da frota.');
    expect(marcado).toContain('Tentar novamente');
    expect(marcado).toContain('Fiat Argo Drive 1.0');
    expect(marcado.indexOf('Não foi possível carregar o resumo da frota.')).toBeLessThan(marcado.indexOf('Fiat Argo Drive 1.0'));
  });

  it('resumo com dados: não mostra o aviso de erro', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).not.toContain('Não foi possível carregar o resumo da frota.');
  });
});

describe('PainelFrotaPagina: pílulas, busca e categoria', () => {
  beforeEach(() => {
    vi.mocked(useListarVeiculos).mockReset();
    vi.mocked(usePainelVisaoGeral).mockReset();
    vi.mocked(useCategorias).mockReset();
  });

  it('pílulas com a contagem: Todos soma os seis status; Todos vem marcado no começo', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toContain('Todos');
    expect(marcado).toContain('Disponíveis');
    expect(marcado).toContain('Locados em trânsito');
    expect(marcado).toContain('Oficina / revisão');
    expect(marcado).toContain('Reservados');
    expect(marcado).toContain('>53<');
    expect(marcado).toMatch(/aria-pressed="true"[^>]*>(<span>Todos<\/span>)/);
  });

  it('sem o resumo, cada pílula mostra o valor ausente no próprio chip', () => {
    const marcado = renderToStaticMarkup(
      <PilulasStatusFrota valorSelecionado="" contagens={null} aoEscolher={() => undefined} />,
    );
    const botoes = marcado.match(/<button[^>]*>.*?<\/button>/g) ?? [];

    expect(botoes).toHaveLength(5);
    for (const botao of botoes) {
      expect(botao).toContain('>—</span>');
    }
  });

  it('a busca tem rótulo para leitor de tela e a opção de todas as categorias', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toContain('Buscar veículo');
    expect(marcado).toContain('Filtrar por placa, chassi, modelo ou marca');
    expect(marcado).toContain('Todas as categorias (grupos)');
    expect(marcado).toContain('Grupo B - Hatch Compacto 1.0');
  });
});

describe('PainelFrotaPagina: estados da lista', () => {
  beforeEach(() => {
    vi.mocked(useListarVeiculos).mockReset();
    vi.mocked(usePainelVisaoGeral).mockReset();
    vi.mocked(useCategorias).mockReset();
  });

  it('carregando: tabela com esqueletos e aria-busy', () => {
    const marcado = renderizar({ isPending: true, data: undefined });

    expect(marcado).toContain('aria-busy="true"');
    expect(marcado).not.toContain('Nenhum veículo');
  });

  it('vazio sem filtro: convida a cadastrar, sem repetir a mensagem no rodapé', () => {
    const marcado = renderizar({ data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 } });

    expect(marcado).toContain('Nenhum veículo cadastrado.');
    expect(marcado).toContain('Cadastre o primeiro veículo para ele aparecer nesta lista.');
    expect(marcado).not.toContain('Nenhum registro encontrado.');
  });

  it('enquanto a próxima consulta carrega, a lista vazia é a da resposta anterior: texto sem filtro, rodapé sem repetir o vazio', () => {
    const marcado = renderizar({
      data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 },
      isPlaceholderData: true,
    });

    expect(marcado).toContain('Nenhum veículo cadastrado.');
    expect(marcado).not.toContain('Nenhum veículo encontrado.');
    expect(marcado).not.toContain('Nenhum registro encontrado.');
  });

  it('enquanto a próxima consulta carrega, o rodapé mostra a página, as linhas da tela e o total da resposta', () => {
    const marcado = renderizar({
      data: { itens: [VEICULO], total: 25, pagina: 1, tamanhoPagina: 10 },
      isPlaceholderData: true,
    });

    expect(marcado).toContain('Exibindo');
    expect(marcado).toContain('>25</span>');
  });

  it('vazio com filtro: oferece limpar os filtros (componente de estado vazio)', () => {
    const marcado = renderToStaticMarkup(<EstadoVazioFrota comFiltro aoLimpar={() => undefined} podeCadastrar={false} />);

    expect(marcado).toContain('Nenhum veículo encontrado.');
    expect(marcado).toContain('Ajuste a busca ou os filtros e tente de novo.');
    expect(marcado).toContain('Limpar filtros');
  });

  it('vazio sem filtro: o botão Cadastrar veículo só aparece para quem pode cadastrar (Z8)', () => {
    const comPermissao = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}><MemoryRouter>
        <EstadoVazioFrota comFiltro={false} aoLimpar={() => undefined} podeCadastrar />
      </MemoryRouter></QueryClientProvider>,
    );
    const semPermissao = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}><MemoryRouter>
        <EstadoVazioFrota comFiltro={false} aoLimpar={() => undefined} podeCadastrar={false} />
      </MemoryRouter></QueryClientProvider>,
    );

    expect(comPermissao).toContain('href="/back-office/frota/veiculos/novo"');
    expect(semPermissao).not.toContain('/back-office/frota/veiculos/novo');
    expect(semPermissao).toContain('Nenhum veículo cadastrado.');
  });

  it('erro: mensagem amigável, sem a técnica, com Tentar novamente', () => {
    const erro = new ErroApi({ status: 500, mensagem: 'Ocorreu um erro inesperado no servidor. Tente novamente em instantes.' });
    const marcado = renderizar({ isError: true, error: erro, data: undefined });

    expect(marcado).toContain('Não foi possível carregar a frota.');
    expect(marcado).toContain('Ocorreu um erro inesperado no servidor. Tente novamente em instantes.');
    expect(marcado).toContain('Tentar novamente');
    expect(marcado).not.toContain('Nenhum veículo cadastrado.');
  });

  it('lista com dados: linha do veículo, rodapé com o total e o seletor de linhas', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toContain('Fiat Argo Drive 1.0');
    expect(marcado).toContain('veículos cadastrados');
    expect(marcado).toContain('Linhas por página:');
  });

  it('erro de capa vindo do servidor aparece como aviso, com o texto que ele mandou', () => {
    const marcado = renderizar({
      data: { ...LISTA, itens: [{ ...VEICULO, fotoCapa: null, erroFotoCapa: 'Não foi possível carregar a foto agora.' }] },
    });

    expect(marcado).toContain('Não foi possível carregar a foto agora.');
  });
});

describe('PainelFrotaPagina: detalhe do veículo selecionado e ações por cargo', () => {
  beforeEach(() => {
    vi.mocked(useListarVeiculos).mockReset();
    vi.mocked(usePainelVisaoGeral).mockReset();
    vi.mocked(useCategorias).mockReset();
  });

  it('a tabela não tem coluna de ações: o nome do veículo é o botão de seleção', () => {
    const marcado = renderizar({ data: LISTA }, {}, 'GESTOR_FROTA');

    expect(marcado).toMatch(/<button[^>]*aria-pressed="true"[^>]*>Fiat Argo Drive 1\.0<\/button>/);
    expect(marcado).not.toContain('>Ações<');
    expect(marcado).not.toContain('title="Menu Operacional"');
  });

  it('GESTOR_FROTA vê o detalhe do veículo com Ver detalhes, Editar e as ações de troca de status', () => {
    const marcado = renderizar({ data: LISTA }, {}, 'GESTOR_FROTA');

    expect(marcado).toContain('aria-label="Fiat Argo Drive 1.0"');
    expect(marcado).toContain('href="/back-office/frota/veiculos/7/editar"');
    expect(marcado).toContain('Ver detalhes');
    expect(marcado).toContain('Editar');
    expect(marcado).toContain('Enviar para manutenção');
    expect(marcado).toContain('Dar baixa');
  });

  it('ADMINISTRADOR também vê as ações de troca de status no detalhe', () => {
    const marcado = renderizar({ data: LISTA }, {}, 'ADMINISTRADOR');

    expect(marcado).toContain('Enviar para manutenção');
    expect(marcado).toContain('href="/back-office/frota/veiculos/novo"');
  });

  it('VENDEDOR e FINANCEIRO não veem o menu de três pontos nem o botão Cadastrar novo veículo', () => {
    for (const cargo of ['VENDEDOR', 'FINANCEIRO'] as const) {
      const marcado = renderizar({ data: LISTA }, {}, cargo);

      expect(marcado, cargo).not.toContain('Menu operacional do veículo');
      expect(marcado, cargo).not.toContain('Cadastrar novo veículo');
    }
  });

  it('os outros cargos não veem as ações de troca (o servidor confere de qualquer forma)', () => {
    for (const cargo of ['ATENDENTE', 'VENDEDOR', 'FINANCEIRO', 'ADMINISTRATIVO'] as const) {
      const marcado = renderizar({ data: LISTA }, {}, cargo);

      expect(marcado, cargo).not.toContain('Enviar para manutenção');
      expect(marcado, cargo).not.toContain('Dar baixa');
    }
  });

  it('lote 4: criar veículo só para GESTOR_FROTA e ADMINISTRADOR; Ver detalhes abre para todos (em modo leitura para quem não edita)', () => {
    for (const cargo of ['GESTOR_FROTA', 'ADMINISTRADOR'] as const) {
      const marcado = renderizar({ data: LISTA }, {}, cargo);

      expect(marcado, cargo).toContain('href="/back-office/frota/veiculos/novo"');
      expect(marcado, cargo).toContain('href="/back-office/frota/veiculos/7/editar"');
    }
    for (const cargo of ['ATENDENTE', 'VENDEDOR', 'FINANCEIRO', 'ADMINISTRATIVO'] as const) {
      const marcado = renderizar({ data: LISTA }, {}, cargo);

      expect(marcado, cargo).not.toContain('/back-office/frota/veiculos/novo');
      expect(marcado, cargo).not.toContain('>Editar<');
      expect(marcado, cargo).toContain('href="/back-office/frota/veiculos/7/editar"');
      expect(marcado, cargo).toContain('Ver detalhes');
    }
  });

  it('sem sessão de cargo não há botão de cadastro; Ver detalhes segue no detalhe (a rota exige login, não cargo)', () => {
    const marcado = renderizar({ data: LISTA }, {}, null);

    expect(marcado).not.toContain('/back-office/frota/veiculos/novo');
    expect(marcado).toContain('Ver detalhes');
  });

  it('sem sessão de cargo, nenhuma ação de troca aparece no HTML', () => {
    const marcado = renderizar({ data: LISTA }, {}, null);

    expect(marcado).not.toContain('Enviar para manutenção');
    expect(marcado).not.toContain('Dar baixa');
  });
});

describe('PainelFrotaPagina: alternância Painel | Lista', () => {
  /** Renderiza a tela num caminho dado (a alternância marca a opção pelo caminho atual). */
  function renderizarNoCaminho(caminho: string): string {
    vi.mocked(useListarVeiculos).mockReturnValue(consultaListagem({ data: LISTA }));
    vi.mocked(usePainelVisaoGeral).mockReturnValue(consultaPainel({}));
    vi.mocked(useCategorias).mockReturnValue({ data: CATEGORIAS, isPending: false } as unknown as ConsultaCategorias);
    vi.mocked(useAlterarStatusVeiculo).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
      variables: undefined,
    } as unknown as TrocaStatus);
    return renderToStaticMarkup(
      <AutenticacaoContexto.Provider value={autenticacaoCom('GESTOR_FROTA')}>
        <AvisoProvider>
          <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[caminho]}>
            <ProvedorFiltrosFrota>
              <PainelFrotaPagina />
            </ProvedorFiltrosFrota>
          </MemoryRouter></QueryClientProvider>
        </AvisoProvider>
      </AutenticacaoContexto.Provider>,
    );
  }

  it('no Painel, a opção Painel vem marcada (aria-current) e Lista aponta para a lista da frota', () => {
    const marcado = renderizarNoCaminho('/back-office/frota');

    expect(marcado).toMatch(/aria-current="page"[^>]*>Painel</);
    expect(marcado).not.toMatch(/aria-current="page"[^>]*>Lista</);
    expect(marcado).toContain('href="/back-office/frota/veiculos"');
  });

  it('o Exportar Relatório do protótipo não aparece no cabeçalho', () => {
    const marcado = renderizarNoCaminho('/back-office/frota');

    expect(marcado).not.toContain('Exportar Relatório');
  });
});

describe('PainelFrotaPagina: erro das categorias (aviso ao lado do filtro)', () => {
  beforeEach(() => {
    vi.mocked(useListarVeiculos).mockReset();
    vi.mocked(usePainelVisaoGeral).mockReset();
    vi.mocked(useCategorias).mockReset();
  });

  it('com erro nas categorias, aparecem o aviso e o botão Tentar novamente dentro do mesmo alerta', () => {
    const marcado = renderizar({ data: LISTA }, {}, 'GESTOR_FROTA', { data: undefined, isPending: false, isError: true });

    expect(marcado).toMatch(
      /role="alert"[^>]*>(?:(?!<\/div>)[\s\S])*Não foi possível carregar as categorias\.(?:(?!<\/div>)[\s\S])*<button[^>]*>(?:(?!<\/button>)[\s\S])*Tentar novamente/,
    );
  });

  it('com as categorias carregadas, aparecem as opções e nenhum aviso de categoria', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toContain('Grupo B - Hatch Compacto 1.0');
    expect(marcado).not.toContain('Não foi possível carregar as categorias.');
    expect(marcado).not.toContain('role="alert"');
  });

  it('com erro só nas categorias, a lista de veículos continua aparecendo', () => {
    const marcado = renderizar({ data: LISTA }, {}, 'GESTOR_FROTA', { data: undefined, isPending: false, isError: true });

    expect(marcado).toContain('Não foi possível carregar as categorias.');
    expect(marcado).toContain('Fiat Argo Drive 1.0');
    expect(marcado).not.toContain('Não foi possível carregar a frota.');
  });
});

describe('PainelFrotaPagina: o que não pode aparecer', () => {
  it('nenhum termo de patio, telemetria, exportação, sinistro, laudo ou transferência na tela', () => {
    const marcado = renderizar({ data: LISTA }).toLowerCase();

    for (const termo of ['pátio', 'patio', 'telemetria', 'exportar', 'sinistro', 'laudo', 'transferir', 'agência', 'câmbio', 'motor', 'lote', 'histórico do veículo']) {
      expect(marcado, termo).not.toContain(termo);
    }
  });
});

describe('PainelFrotaPagina: estrutura da página do back office e pílulas do protótipo', () => {
  beforeEach(() => {
    vi.mocked(useListarVeiculos).mockReset();
    vi.mocked(usePainelVisaoGeral).mockReset();
    vi.mocked(useCategorias).mockReset();
  });

  it('a raiz é o ConteudoBackOffice (margem de página e respiro no topo), como o cadastro de veículo', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toMatch(/^<div class="[^"]*px-margem-pagina[^"]*pb-\[4\.5rem\][^"]*pt-9[^"]*"/);
    expect(marcado.indexOf('px-margem-pagina')).toBeLessThan(marcado.indexOf('<h1'));
  });

  it('pílulas na ordem do protótipo: Locados, Disponíveis, Reservados, Oficina', () => {
    const marcado = renderizar({ data: LISTA });
    // Só os botões de pílula (têm aria-pressed): a barra de distribuição também cita os mesmos rótulos.
    const botoes = marcado.match(/<button[^>]*aria-pressed[^>]*>[\s\S]*?<\/button>/g) ?? [];
    const rotulos = ['Todos', 'Locados em trânsito', 'Disponíveis', 'Reservados', 'Oficina / revisão'];
    const ordem = botoes
      .map((botao) => rotulos.find((rotulo) => botao.includes(rotulo)))
      .filter((rotulo): rotulo is string => rotulo !== undefined);

    expect(ordem).toEqual(rotulos);
  });

  it('cada pílula mostra o percentual sobre a frota em operação (locados, disponíveis, reservados e oficina)', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toContain('68,0%');
    expect(marcado).toContain('18,0%');
    expect(marcado).toContain('6,0%');
    expect(marcado).toContain('8,0%');
  });

  it('mostra "+32 novos neste mês" com o total vindo do servidor', () => {
    const marcado = renderizar({ data: LISTA });

    expect(marcado).toContain('+32 novos neste mês');
  });

  it('sem o campo veiculosNovosNoMes (servidor antigo), não mostra o texto de novos', () => {
    const painelAntigo: RespostaVisaoGeral = { ...PAINEL };
    delete painelAntigo.veiculosNovosNoMes;
    const marcado = renderizar({ data: LISTA }, { data: painelAntigo });

    expect(marcado).not.toContain('novos neste mês');
  });
});
