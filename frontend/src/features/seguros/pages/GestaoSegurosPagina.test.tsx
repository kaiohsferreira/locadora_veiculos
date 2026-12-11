import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { useApolices, useTotalApolices } from '@/features/seguros/hooks/useApolices';
import { useSinistros } from '@/features/seguros/hooks/useSinistros';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { ErroApi } from '@/types/api';
import type { UsuarioSessao } from '@/types/autenticacao';
import type { CargoFuncionario } from '@/types/enums';
import type { Apolice, FiltroApolices, RespostaApolices } from '@/types/seguros';
import type { Sinistro } from '@/types/sinistros';
import GestaoSegurosPagina from './GestaoSegurosPagina';

// Nenhum teste chama a API: o cliente HTTP vira dublê e os hooks devolvem consultas prontas.
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));
vi.mock('@/features/seguros/hooks/useApolices', () => ({
  useApolices: vi.fn(),
  useTotalApolices: vi.fn(),
  useApolice: vi.fn(),
}));
// A lista de sinistros (seção abaixo das apólices) sem dados por padrão: a tela de apólices não depende dela.
vi.mock('@/features/seguros/hooks/useSinistros', () => ({
  useSinistros: vi.fn(() => ({
    data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 },
    error: null,
    isError: false,
    isPending: false,
    isFetching: false,
    isPlaceholderData: false,
    refetch: vi.fn(),
  })),
  // A contagem de sinistros em aberto (frase do resumo): sem número por padrão, então a frase não aparece.
  useSinistrosEmAberto: vi.fn(() => ({ data: undefined, error: null, isError: false, isPending: true, refetch: vi.fn() })),
}));
vi.mock('@/features/seguros/hooks/useBuscaVeiculoPlaca', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/seguros/hooks/useBuscaVeiculoPlaca')>()),
  useBuscaVeiculoPlaca: () => ({ data: undefined, isError: false, error: null }),
}));

type ConsultaApolices = ReturnType<typeof useApolices>;

/** Lista de sinistros vazia (o padrão do dublê acima), para voltar a ela depois de um teste que põe sinistros. */
const SEM_SINISTROS = {
  data: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 },
  error: null,
  isError: false,
  isPending: false,
  isFetching: false,
  isPlaceholderData: false,
  refetch: vi.fn(),
} as unknown as ReturnType<typeof useSinistros>;

function apolice(id: number, dias: number, parcial: Partial<Apolice> = {}): Apolice {
  return {
    idSeguro: id,
    idVeiculo: 10 + id,
    placaVeiculo: `ABC1D2${id}`,
    seguradora: 'Porto Seguro',
    numeroApolice: `AP-${id}`,
    dataInicio: '2026-01-01',
    dataInicioStr: '01/01/2026',
    dataFim: '2026-12-30',
    dataFimStr: '30/12/2026',
    valorPremio: 3000 + id,
    valorPremioStr: `R$ 3.00${id},00`,
    cobertura: 'Compreensiva, terceiros R$ 100 mil',
    diasParaVencer: dias,
    venceEm60Dias: dias >= 0 && dias <= 60,
    ...parcial,
  };
}

function pagina(itens: Apolice[], total: number, tamanhoPagina = 20): RespostaApolices {
  return { itens, total, pagina: 1, tamanhoPagina };
}

function consulta(parcial: Record<string, unknown>): ConsultaApolices {
  return {
    data: undefined,
    error: null,
    isPending: false,
    isError: false,
    isFetching: false,
    isPlaceholderData: false,
    refetch: vi.fn(),
    ...parcial,
  } as unknown as ConsultaApolices;
}

/** Sessão de funcionário com o cargo dado (null = sessão sem cargo). A tela lê o cargo por usePermissoes. */
function contextoCom(cargo: CargoFuncionario | null): AutenticacaoContextoValor {
  const usuario: UsuarioSessao = {
    nome: 'Lia Rocha',
    perfil: 'funcionario',
    cargo: cargo ?? undefined,
    empresaNomeFantasia: 'Rota Sul Locadora',
  };
  return {
    usuario,
    autenticado: true,
    autenticacaoIgnorada: false,
    entrar: () => undefined,
    sair: () => undefined,
    possuiPerfil: (perfis) => perfis.includes(usuario.perfil),
  };
}

function renderizar(lista: ConsultaApolices, rota = '/back-office/seguros', cargo: CargoFuncionario | null = 'GESTOR_FROTA'): string {
  vi.mocked(useApolices).mockReturnValue(lista);
  vi.mocked(useTotalApolices).mockImplementation((apenasAVencer: boolean) =>
    consulta({ data: pagina([], apenasAVencer ? 4 : 37) }),
  );
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <AutenticacaoContexto.Provider value={contextoCom(cargo)}>
        <MemoryRouter initialEntries={[rota]}>
          <AvisoProvider>
            <GestaoSegurosPagina />
          </AvisoProvider>
        </MemoryRouter>
      </AutenticacaoContexto.Provider>
    </QueryClientProvider>,
  );
}

function filtroPedido(): FiltroApolices {
  const chamadas = vi.mocked(useApolices).mock.calls;
  return chamadas[chamadas.length - 1][0];
}

describe('GestaoSegurosPagina (P9-FE-01)', () => {
  beforeEach(() => {
    vi.mocked(useApolices).mockReset();
    vi.mocked(useTotalApolices).mockReset();
  });

  it('cabeçalho do desenho: título, subtítulo e "Cadastrar apólice" com ícone de mais', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }));

    expect(html).toMatch(/<h1[^>]*>Seguros<\/h1>/);
    expect(html).toContain('Apólices por veículo, com os vencimentos dos próximos 60 dias em destaque.');
    expect(html).toMatch(/>add<\/span>Cadastrar apólice/);
  });

  it('resumo em frase: as apólices cadastradas (com as vencidas) e o trecho que vence em até 60 dias', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }));

    expect(html).toMatch(/<strong[^>]*>37 apólices<\/strong> cadastradas, incluindo as vencidas\./);
    expect(html).toContain('4 vencem em até 60 dias');
    expect(html).toContain('e requerem renovação imediata.');
  });

  it('seção "Apólices da frota em vigência" com o selo de quantidade e o filtro com contagem', () => {
    const html = renderizar(consulta({ data: pagina([apolice(1, 30)], 37) }));

    expect(html).toContain('Apólices da frota em vigência');
    expect(html).toMatch(/data-testid="selo-quantidade"[^>]*>37 apólices</);
    expect(html).toMatch(/aria-pressed="true"(?:(?!<\/button>).)*Todas \(37\)/s);
    expect(html).toMatch(/aria-pressed="false"[^>]*>(?:(?!<\/button>).)*Vencendo em breve \(4\)/s);
  });

  it('cada linha mostra cobertura sob o número, vigência "início a fim" com o prazo, seguradora, prêmio do servidor e status', () => {
    const html = renderizar(
      consulta({ data: pagina([apolice(1, -5), apolice(2, 0), apolice(3, 31), apolice(4, 216, { venceEm60Dias: false })], 4) }),
    );

    expect(html).toMatch(/AP-1<\/span><span[^>]*>Compreensiva, terceiros R\$ 100 mil</);
    expect(html).toContain('01/01/2026 a 30/12/2026');
    expect(html).toContain('Faltam 31 dias. Requer renovação imediata');
    expect(html).toContain('Faltam 216 dias');
    expect(html).toContain('Porto Seguro');
    expect(html).toContain('R$ 3.001,00');
    expect(html).toContain('Vencida há 5 dias');
    expect(html).toContain('Vence hoje');
    expect(html).toContain('Vencendo');
    expect(html).toContain('Vigente');
    expect(html).toContain('Editar');
  });

  it('rodapé com "Itens por página" e o texto da paginação', () => {
    const html = renderizar(consulta({ data: pagina([apolice(1, 30)], 45, 10) }), '/back-office/seguros?itens=10');

    expect(filtroPedido().tamanhoPagina).toBe(10);
    expect(html).toContain('Itens por página:');
    expect(html).toMatch(/<option value="10" selected="">10<\/option>/);
    expect(html).toMatch(/Exibindo <span[^>]*>1–10<\/span> de <span[^>]*>45<\/span> apólices/);
  });

  it('pede ao servidor a página e os filtros do endereço, com 20 por página', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }), '/back-office/seguros?veiculo=7&placa=ABC1D23&aVencer=1&pagina=2');

    expect(filtroPedido()).toEqual({ pagina: 2, tamanhoPagina: 20, apenasAVencer: true, idVeiculo: 7 });
    expect(html).toContain('Placa ABC1D23');
    expect(html).toMatch(/aria-pressed="true"[^>]*>(?:(?!<\/button>).)*Vencendo em breve/s);
    expect(html).toContain('Nenhuma apólice para este veículo');
    expect(html).toContain('Ver todas');
  });

  it('enquanto a página carrega, mostra a tabela carregando e os cartões sem número', () => {
    vi.mocked(useApolices).mockReturnValue(consulta({ isPending: true }));
    vi.mocked(useTotalApolices).mockImplementation(() => consulta({ isPending: true }));
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <AutenticacaoContexto.Provider value={contextoCom('GESTOR_FROTA')}>
          <MemoryRouter initialEntries={['/back-office/seguros']}>
            <AvisoProvider>
              <GestaoSegurosPagina />
            </AvisoProvider>
          </MemoryRouter>
        </AutenticacaoContexto.Provider>
      </QueryClientProvider>,
    );

    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('Nenhuma apólice cadastrada');
    expect(html).not.toContain('Requer renovação imediata');
    expect(html).not.toContain('data-testid="selo-quantidade"');
    expect(html).toContain('Todas');
    expect(html).not.toContain('Todas (');
  });

  it('sem apólices e sem filtro, convida a cadastrar a primeira', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }));

    expect(html).toContain('Nenhuma apólice cadastrada');
    expect(html).toContain('Cadastrar apólice');
  });

  it('Z7: criar e alterar apólice só para GESTOR_FROTA e ADMINISTRADOR; ADMINISTRATIVO vê a lista sem os botões', () => {
    const lista = consulta({ data: pagina([apolice(1, 30)], 1) });
    for (const cargo of ['GESTOR_FROTA', 'ADMINISTRADOR'] as const) {
      const html = renderizar(lista, '/back-office/seguros', cargo);

      expect(html, cargo).toContain('Cadastrar apólice');
      expect(html, cargo).toContain('aria-label="Editar ');
    }

    const administrativo = renderizar(lista, '/back-office/seguros', 'ADMINISTRATIVO');
    expect(administrativo).not.toContain('Cadastrar apólice');
    expect(administrativo).not.toMatch(/aria-label="Editar /);
    // A lista segue: a placa da apólice aparece para quem só lê.
    expect(administrativo).toContain(apolice(1, 30).placaVeiculo);
  });

  it('Z7: sem apólices e sem botão de cadastro, o ADMINISTRATIVO não recebe a frase "Cadastre a primeira apólice"', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }), '/back-office/seguros', 'ADMINISTRATIVO');

    expect(html).toContain('Nenhuma apólice cadastrada');
    expect(html).not.toContain('Cadastrar apólice');
    expect(html).not.toContain('Cadastre a primeira apólice da frota.');
  });

  it('com "a vencer" e nenhuma, explica que nada vence nos próximos 60 dias', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }), '/back-office/seguros?aVencer=1');

    expect(html).toContain('Nenhuma apólice vence nos próximos 60 dias');
  });

  it('falha de conexão mostra o estado de erro com nova tentativa', () => {
    const html = renderizar(consulta({ isError: true, error: new ErroApi({ status: 0, mensagem: 'Sem conexão.' }) }));

    expect(html).toContain('Não foi possível carregar as apólices.');
    expect(html).toContain('Sem conexão.');
    expect(html).toContain('Tentar novamente');
  });

  it('com sinistros no servidor, a seção "Sinistros registrados" aparece com a linha e o link para o detalhe (T3)', () => {
    const sinistro: Sinistro = {
      idSinistro: 892,
      idVeiculo: 4,
      placaVeiculo: 'BRA2E19',
      marcaVeiculo: 'Jeep',
      modeloVeiculo: 'Renegade',
      nomeClienteLocacao: null,
      idSeguro: 3,
      numeroApolice: '0531.02.894120',
      seguradora: 'Porto Seguro Auto',
      idLocacao: 89,
      dataOcorrencia: '2026-11-16',
      dataOcorrenciaStr: '16/11/2026',
      tipo: 'COLISAO',
      descricao: null,
      valorPrejuizo: null,
      valorPrejuizoStr: '',
      status: 'EM_ANALISE',
      protocoloSeguradora: null,
      dataAbertura: '2026-11-16T14:35:00',
      dataAberturaStr: '16/11/2026 14:35',
      avisoSeguradora: null,
    };
    vi.mocked(useSinistros).mockReturnValue({
      data: { itens: [sinistro], total: 1, pagina: 1, tamanhoPagina: 10 },
      error: null,
      isError: false,
      isPending: false,
      isFetching: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSinistros>);
    try {
      const html = renderizar(consulta({ data: pagina([apolice(1, 30)], 1) }));

      expect(html).toContain('Sinistros registrados');
      expect(html).toContain('1 sinistro');
      expect(html).toContain('SIN-2026-0892');
      expect(html).toContain('href="/back-office/seguros/sinistros/892"');
    } finally {
      vi.mocked(useSinistros).mockReturnValue(SEM_SINISTROS);
    }
  });
});
