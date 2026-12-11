import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { useSinistros } from '@/features/seguros/hooks/useSinistros';
import { ErroApi } from '@/types/api';
import type { RespostaSinistros, Sinistro } from '@/types/sinistros';
import { ListaSinistros } from './ListaSinistros';

// Nenhum teste chama a API: o cliente HTTP vira dublê e o hook devolve a consulta pronta.
vi.mock('@/api/client', () => ({ api: { get: vi.fn() } }));
vi.mock('@/features/seguros/hooks/useSinistros', () => ({ useSinistros: vi.fn() }));

function sinistro(id: number, parcial: Partial<Sinistro> = {}): Sinistro {
  return {
    idSinistro: id,
    idVeiculo: 4,
    placaVeiculo: 'abc1234',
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

function pagina(itens: Sinistro[], total: number): RespostaSinistros {
  return { itens, total, pagina: 1, tamanhoPagina: 10 };
}

type Consulta = ReturnType<typeof useSinistros>;

function consulta(parcial: Record<string, unknown>): Consulta {
  return {
    data: undefined,
    error: null,
    isError: false,
    isPending: false,
    isFetching: false,
    isPlaceholderData: false,
    refetch: vi.fn(),
    ...parcial,
  } as unknown as Consulta;
}

function renderizar(lista: Consulta): string {
  vi.mocked(useSinistros).mockReturnValue(lista);
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/back-office/seguros']}>
      <ListaSinistros />
    </MemoryRouter>,
  );
}

describe('ListaSinistros (tela 13, seção de sinistros)', () => {
  beforeEach(() => vi.mocked(useSinistros).mockReset());

  it('pede a primeira página com 10 por página', () => {
    renderizar(consulta({ data: pagina([], 0) }));

    expect(vi.mocked(useSinistros)).toHaveBeenCalledWith({ pagina: 1, tamanhoPagina: 10 });
  });

  it('cada linha mostra o código novo, a placa formatada, marca e modelo, a data, o tipo, o status e o link', () => {
    const html = renderizar(consulta({ data: pagina([sinistro(892), sinistro(12345, { placaVeiculo: 'BRA2E19', tipo: 'ROUBO', status: 'ABERTO' })], 2) }));

    expect(html).toContain('Sinistros registrados');
    expect(html).toContain('2 sinistros');
    expect(html).toContain('SIN-2026-0892');
    expect(html).toContain('SIN-2026-12345');
    expect(html).toContain('ABC-1234');
    expect(html).toContain('BRA2E19');
    expect(html).toContain('Jeep Renegade');
    expect(html).toContain('16/11/2026');
    expect(html).toContain('Colisão');
    expect(html).toContain('Roubo');
    expect(html).toContain('Em análise');
    expect(html).toContain('Aberto');
  });

  it('o código é o link para a tela 07 do sinistro; o nome acessível do link leva o código inteiro', () => {
    const html = renderizar(consulta({ data: pagina([sinistro(892)], 1) }));

    expect(html).toContain('href="/back-office/seguros/sinistros/892"');
    expect(html).toMatch(/aria-label="Ver detalhe do sinistro SIN-2026-0892"[^>]*>SIN-2026-0892<\/a>/);
    expect(html).not.toContain('>Ver detalhe<');
  });

  it('o rodapé traz "Itens por página" com 10, 20 e 50', () => {
    const html = renderizar(consulta({ data: pagina([sinistro(1)], 25) }));

    expect(html).toContain('Itens por página:');
    expect(html).toMatch(/<option value="10"[^>]*>10<\/option>/);
    expect(html).toMatch(/<option value="20"[^>]*>20<\/option>/);
    expect(html).toMatch(/<option value="50"[^>]*>50<\/option>/);
  });

  it('sem sinistros mostra o estado vazio, sem paginação', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }));

    expect(html).toContain('Nenhum sinistro registrado.');
    expect(html).toContain('0 sinistros');
    expect(html).not.toContain('Itens por página:');
  });

  it('carregando mostra a tabela em carregamento', () => {
    const html = renderizar(consulta({ isPending: true }));

    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('Nenhum sinistro registrado.');
  });

  it('falha ao carregar mostra o erro com "Tentar novamente" e a mensagem amigável', () => {
    const html = renderizar(consulta({ isError: true, error: new ErroApi({ status: 0, mensagem: 'Sem conexão com o servidor.' }) }));

    expect(html).toContain('Não foi possível carregar os sinistros.');
    expect(html).toContain('Sem conexão com o servidor.');
    expect(html).toContain('Tentar novamente');
    expect(html).not.toContain('Nenhum sinistro registrado.');
  });
});
