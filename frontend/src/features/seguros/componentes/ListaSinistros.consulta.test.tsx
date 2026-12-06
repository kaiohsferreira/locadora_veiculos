import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
import { SINISTROS_COLUNA_CODIGO } from '@/lib/mensagensSinistro';
import { useSinistros } from '@/features/seguros/hooks/useSinistros';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { RespostaSinistros, Sinistro } from '@/types/sinistros';
import { ListaSinistros, type ListaSinistrosProps } from './ListaSinistros';

vi.mock('@/api/client', () => ({ api: { get: vi.fn() } }));
vi.mock('@/features/seguros/hooks/useSinistros', () => ({ useSinistros: vi.fn() }));

const OPCOES: readonly OpcaoLocadoraConsulta[] = [
  { idLocadora: 2, nomeFantasia: 'Rota Sul Locadora', cidade: 'Curitiba', uf: 'PR', desativada: false },
];

function sinistro(parcial: Partial<Sinistro> = {}): Sinistro {
  return {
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
    ...parcial,
  };
}

function renderizar(props: ListaSinistrosProps = {}, itens: Sinistro[] = [sinistro()]): string {
  const resposta: RespostaSinistros = { itens, total: itens.length, pagina: 1, tamanhoPagina: 10 };
  vi.mocked(useSinistros).mockReturnValue({
    data: resposta,
    error: null,
    isError: false,
    isPending: false,
    isFetching: false,
    isPlaceholderData: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useSinistros>);
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/back-office/seguros']}>
      <ListaSinistros {...props} />
    </MemoryRouter>,
  );
}

/** Só o cabeçalho da tabela de sinistros, na ordem dos títulos. */
function titulosDoCabecalho(marcado: string): string[] {
  const cabecalho = marcado.slice(marcado.indexOf('<thead'), marcado.indexOf('</thead>'));
  return [...cabecalho.matchAll(/<th[^>]*>(?:<[^>]+>)*([^<]*)/g)].map((item) => item[1].trim()).filter((texto) => texto !== '');
}

describe('ListaSinistros com a locadora da equipe da plataforma', () => {
  beforeEach(() => vi.mocked(useSinistros).mockReset());

  it('fora da equipe: sem coluna Locadora e a consulta é a de sempre', () => {
    const marcado = renderizar({}, [sinistro({ idLocadora: 2, nomeLocadora: 'Rota Sul Locadora' })]);

    expect(titulosDoCabecalho(marcado)).not.toContain(MENSAGEM_CONSULTA_ROTULO_LOCADORA);
    expect(marcado).not.toContain('Rota Sul Locadora');
    expect(vi.mocked(useSinistros)).toHaveBeenCalledWith({ pagina: 1, tamanhoPagina: 10 });
  });

  it('equipe: a coluna Locadora entra logo depois do código, com cidade e UF das opções', () => {
    const marcado = renderizar(
      { mostrarLocadora: true, opcoesLocadoras: OPCOES },
      [sinistro({ idLocadora: 2, nomeLocadora: 'Rota Sul Locadora' })],
    );

    const titulos = titulosDoCabecalho(marcado);
    expect(titulos[0]).toBe(SINISTROS_COLUNA_CODIGO);
    expect(titulos[1]).toBe(MENSAGEM_CONSULTA_ROTULO_LOCADORA);
    expect(marcado).toContain('Rota Sul Locadora');
    expect(marcado).toContain('Curitiba/PR');
  });

  it('a lista não ganha atributo nem id novos: o "Ver detalhe" e o código ficam como antes, para todos', () => {
    const marcado = renderizar({}, [sinistro()]);

    expect(marcado).not.toContain('aria-describedby');
    expect(marcado).not.toContain('codigo-sinistro-892');
    expect(marcado).toMatch(/aria-label="Ver detalhe do sinistro SIN-2026-0892"[^>]*>Ver detalhe</);
  });

  it('na equipe, o nome acessível do "Ver detalhe" continua com o código do sinistro', () => {
    const marcado = renderizar({ mostrarLocadora: true, opcoesLocadoras: OPCOES }, [sinistro({ idLocadora: 2, nomeLocadora: 'Rota Sul Locadora' })]);

    expect(marcado).toMatch(/aria-label="Ver detalhe do sinistro SIN-2026-0892"/);
    expect(marcado).not.toContain('aria-describedby');
  });

  it('com uma locadora escolhida, a consulta leva idLocadora e a página volta a 1', () => {
    renderizar({ idLocadora: 2, mostrarLocadora: true, opcoesLocadoras: OPCOES });

    expect(vi.mocked(useSinistros)).toHaveBeenLastCalledWith({ pagina: 1, tamanhoPagina: 10, idLocadora: 2 });
  });

  it('com as opções em erro (undefined), a linha ainda mostra o nome que o servidor mandou', () => {
    const marcado = renderizar(
      { mostrarLocadora: true, opcoesLocadoras: undefined },
      [sinistro({ idLocadora: 2, nomeLocadora: 'Rota Sul Locadora' })],
    );

    expect(marcado).toContain('Rota Sul Locadora');
    expect(marcado).toContain('SIN-2026-0892');
    expect(marcado).not.toContain('Curitiba/PR');
  });
});
