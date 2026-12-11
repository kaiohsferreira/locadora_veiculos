import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AvisoProvider } from '@/components/ui';
import { useCatalogoSeminovos } from '@/features/vendas/hooks/useCatalogoSeminovos';
import { textoAbrirFiltros } from '@/lib/mensagensCatalogo';
import { ErroApi } from '@/types/api';
import type { FiltroCatalogo, RespostaCatalogo, VeiculoAVenda } from '@/types/vendas';
import CatalogoSeminovosPagina from './CatalogoSeminovosPagina';

// Nenhum teste chama a API: o cliente HTTP vira dublê e o hook devolve consultas prontas.
vi.mock('@/api/client', () => ({
  api: { get: vi.fn() },
}));
vi.mock('@/features/vendas/hooks/useCatalogoSeminovos', () => ({ useCatalogoSeminovos: vi.fn() }));

type ConsultaCatalogo = ReturnType<typeof useCatalogoSeminovos>;

function veiculo(id: number, parcial: Partial<VeiculoAVenda> = {}): VeiculoAVenda {
  return {
    idVeiculo: id,
    marca: 'Jeep',
    modelo: `Renegade ${id}`,
    anoFabricacao: 2022,
    anoModelo: 2023,
    cor: 'Preto',
    kmAtual: 30000,
    categoriaNome: 'SUV',
    valorVenda: 80000 + id,
    valorVendaStr: `R$ 80.00${id},00`,
    locadoraNomeFantasia: 'Locadora Um',
    locadoraCidade: 'Campinas',
    locadoraUf: 'SP',
    fotoCapa: null,
    erroFotoCapa: null,
    ...parcial,
  };
}

function pagina(itens: VeiculoAVenda[], total: number, numero = 1): RespostaCatalogo {
  return { itens, total, pagina: numero, tamanhoPagina: 20 };
}

function consulta(parcial: Record<string, unknown>): ConsultaCatalogo {
  return {
    data: undefined,
    error: null,
    isPending: false,
    isError: false,
    isFetching: false,
    isPlaceholderData: false,
    refetch: vi.fn(),
    ...parcial,
  } as unknown as ConsultaCatalogo;
}

function renderizar(resultado: ConsultaCatalogo, rota = '/seminovos'): string {
  vi.mocked(useCatalogoSeminovos).mockReturnValue(resultado);
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[rota]}>
      <AvisoProvider>
        <CatalogoSeminovosPagina />
      </AvisoProvider>
    </MemoryRouter>,
  );
}

/** Filtro que a tela pediu ao hook na última renderização. */
function filtroPedido(): FiltroCatalogo {
  const chamadas = vi.mocked(useCatalogoSeminovos).mock.calls;
  return chamadas[chamadas.length - 1][0];
}

describe('CatalogoSeminovosPagina (P6-FE-01)', () => {
  beforeEach(() => vi.mocked(useCatalogoSeminovos).mockReset());

  it('mostra a faixa escura com o título, o subtítulo e o total de veículos', () => {
    const html = renderizar(consulta({ data: pagina([veiculo(4), veiculo(5)], 148) }));

    expect(html).toContain('Seminovos exclusivos das locadoras parceiras');
    expect(html).toMatch(/data-testid="total-estoque"[^>]*>148</);
    expect(html).toContain('veículos em estoque');
    expect(html.match(/<h1/g)?.length).toBe(1);
  });

  it('mostra "N veículos em destaque, ordenados por menor preço" com os carros da página', () => {
    const html = renderizar(consulta({ data: pagina([veiculo(4), veiculo(5)], 148) }));

    expect(html).toMatch(/data-testid="em-destaque"[^>]*>2 veículos em destaque</);
    expect(html).toContain(', ordenados por menor preço');
    expect(html).not.toContain('Ordenado por:');
  });

  it('a coluna de filtros fica sempre visível no computador (a partir de 1024px), com Marca, preço, ano e km', () => {
    const html = renderizar(consulta({ data: pagina([veiculo(4)], 1) }));

    expect(html).toMatch(/<aside[^>]*lg:w-60[^>]*>/);
    expect(html).toContain('class="hidden flex-col gap-5 rounded-painel border border-linha bg-branco p-5 lg:flex"');
    expect(html).toContain('<h2 class="text-titulo-secao text-preto">Filtros</h2>');
    for (const rotulo of ['Marca', 'Faixa de preço (R$)', 'Ano do modelo', 'Quilometragem máxima (km)']) {
      expect(html).toContain(rotulo);
    }
    expect(html).not.toContain('aria-expanded');
    expect(html).not.toContain('catalogo-filtros-avancados');
  });

  it('o cartão tem a marca e o modelo no nome, o ano, a cor e "Preço à vista" com o texto do servidor', () => {
    const html = renderizar(
      consulta({ data: pagina([veiculo(4, { anoFabricacao: 2023, anoModelo: 2023, valorVendaStr: 'R$ 78.900,00' })], 1) }),
    );

    expect(html).toContain('<h2 class="text-titulo-evento text-preto">Jeep Renegade 4</h2>');
    expect(html).toContain('2023/2023');
    expect(html).toContain('Cor');
    expect(html).toContain('Preto');
    expect(html).toMatch(/Preço à vista<\/span><p[^>]*>R\$ 78\.900,00<\/p>/);
    expect(html).toContain('30.000 km');
  });

  it('a grade tem 3 colunas a partir de 1280px e 2 a partir de 640px, e cada cartão leva à proposta', () => {
    const html = renderizar(consulta({ data: pagina([veiculo(4), veiculo(5)], 37) }));

    expect(html).toContain('grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3');
    expect(html).toContain('href="/seminovos/4/proposta"');
    expect(html).toContain('href="/seminovos/5/proposta"');
    expect(html).toContain('Simular e fazer proposta');
  });

  it('pede ao servidor a página e os filtros do endereço, com 20 por página', () => {
    renderizar(consulta({ data: pagina([], 0) }), '/seminovos?marca=jeep&precoMaximo=100000&pagina=2');

    expect(filtroPedido()).toEqual({ pagina: 2, tamanhoPagina: 20, marca: 'jeep', precoMaximo: 100000 });
  });

  it('mostra as etiquetas dos filtros ativos, o contador no botão do celular e a contagem da lista', () => {
    const html = renderizar(consulta({ data: pagina([veiculo(4)], 1) }), '/seminovos?marca=jeep&kmMaximo=50000');

    expect(html).toContain('Marca: jeep');
    expect(html).toContain('Até 50.000 km');
    expect(html).toContain('aria-label="Abrir os filtros (2 ativos)"');
    expect(html).toContain('1 veículo em destaque');
  });

  it('com erroFotoCapa, o cartão mostra o aviso do servidor uma única vez', () => {
    const html = renderizar(
      consulta({ data: pagina([veiculo(4, { erroFotoCapa: 'A foto do veículo está indisponível no momento.' })], 1) }),
    );

    expect(html.split('A foto do veículo está indisponível no momento.').length - 1).toBe(1);
  });

  it('o texto da paginação diz o intervalo da página e o total', () => {
    const itens = Array.from({ length: 20 }, (_, indice) => veiculo(indice + 1));
    const html = renderizar(consulta({ data: pagina(itens, 45, 2) }), '/seminovos?pagina=2');

    expect(html).toMatch(/Exibindo <span[^>]*>21–40<\/span> de <span[^>]*>45<\/span> seminovos disponíveis/);
    expect(html).toContain('aria-label="Página 3"');
  });

  it('com ?pagina= além da última, não diz que o catálogo está vazio: carrega a última página', () => {
    const html = renderizar(consulta({ data: pagina([], 45, 99) }), '/seminovos?pagina=99');

    expect(filtroPedido().pagina).toBe(99);
    expect(html).not.toContain('Nenhum seminovo à venda');
    expect(html).not.toContain('Nenhum seminovo encontrado');
    expect(html).toContain('aria-busy="true"');
  });

  it('sem resultado com filtro, sugere limpar os filtros', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }), '/seminovos?marca=ferrari');

    expect(html).toContain('Nenhum seminovo encontrado com esses filtros');
    expect(html).toContain('Limpar filtros');
  });

  it('catálogo vazio sem filtro tem outra mensagem', () => {
    const html = renderizar(consulta({ data: pagina([], 0) }));

    expect(html).toContain('Nenhum seminovo à venda no momento');
  });

  it('enquanto a primeira página carrega, mostra os cartões cinzas', () => {
    const html = renderizar(consulta({ isPending: true }));

    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('em destaque');
  });

  it('o esqueleto da foto usa a mesma proporção 4:3 do cartão real', () => {
    const carregando = renderizar(consulta({ isPending: true }));
    const cartao = renderizar(consulta({ data: pagina([veiculo(4)], 1) }));

    expect(carregando).toContain('aspect-[4/3] w-full');
    expect(cartao).toContain('aspect-[4/3] w-full');
  });

  it('falha de conexão mostra o estado de erro com nova tentativa', () => {
    const html = renderizar(consulta({ isError: true, error: new ErroApi({ status: 0, mensagem: 'Sem conexão.' }) }));

    expect(html).toContain('Sem conexão.');
    expect(html).toContain('Tentar novamente');
  });

  describe('no celular e no tablet (P6-FE-04, abaixo de 1024px)', () => {
    it('tem a busca rápida por marca e o botão que abre os filtros numa janela, até a largura de lg', () => {
      const html = renderizar(consulta({ data: pagina([veiculo(4)], 1) }));

      expect(html).toMatch(/<form class="flex items-center gap-2 lg:hidden" aria-label="Buscar por marca"/);
      expect(html).toContain('id="catalogo-busca-marca"');
      expect(html).toContain('placeholder="Buscar por marca (ex.: Jeep)"');
      expect(html).toMatch(/aria-haspopup="dialog" aria-label="Abrir os filtros"/);
    });

    it('a busca mostra a marca do endereço e o botão conta os filtros ativos', () => {
      const html = renderizar(consulta({ data: pagina([veiculo(4)], 1) }), '/seminovos?marca=jeep&kmMaximo=50000');

      expect(html).toMatch(/id="catalogo-busca-marca"[^>]*value="jeep"/);
      expect(html).toContain('aria-label="Abrir os filtros (2 ativos)"');
    });

    it('com um filtro ativo, o nome do botão usa o singular ("1 ativo")', () => {
      const html = renderizar(consulta({ data: pagina([veiculo(4)], 1) }), '/seminovos?marca=jeep');

      expect(html).toContain('aria-label="Abrir os filtros (1 ativo)"');
      expect(html).not.toContain('(1 ativos)');
    });

    it('sem filtro ativo, o botão só diz "Abrir os filtros"', () => {
      const html = renderizar(consulta({ data: pagina([veiculo(4)], 1) }));

      expect(html).toContain('aria-label="Abrir os filtros"');
      expect(html).not.toContain('(0 ativos)');
    });

    it('a lista tem o título "Veículos disponíveis" só abaixo de 1024px', () => {
      const html = renderizar(consulta({ data: pagina([veiculo(4)], 1) }));

      expect(html).toMatch(/<h2 class="[^"]*lg:hidden">Veículos disponíveis<\/h2>/);
    });

    it('o preço do cartão vem do servidor, sem separar centavos', () => {
      const html = renderizar(consulta({ data: pagina([veiculo(4, { valorVendaStr: 'R$ 104.500,00' })], 1) }));

      expect(html).toContain('R$ 104.500,00');
    });

    it('a grade é de uma coluna no celular e nada tem largura fixa maior que 375px', () => {
      const html = renderizar(consulta({ data: pagina([veiculo(4), veiculo(5)], 2) }));

      expect(html).toContain('grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3');
      // Largura fixa (w-[...] e min-w-[...]) acima de 375 px; max-w-[...] é limite máximo e não entra.
      expect(html).not.toMatch(/(?<![\w-])(?:w|min-w)-\[(?:3[8-9]\d|[4-9]\d\d|\d{4,})px\]/);
    });

    it('a coluna de filtros some abaixo de 1024px, e a busca do celular some a partir de 1024px', () => {
      const html = renderizar(consulta({ data: pagina([veiculo(4)], 1) }));

      expect(html).toContain('class="flex items-center gap-2 lg:hidden"');
      expect(html).toContain('class="hidden flex-col gap-5 rounded-painel border border-linha bg-branco p-5 lg:flex"');
    });

    it('o texto do botão de filtros do celular é o mesmo do cálculo de singular e plural', () => {
      expect(textoAbrirFiltros(0)).toBe('Abrir os filtros');
      expect(textoAbrirFiltros(1)).toBe('Abrir os filtros (1 ativo)');
      expect(textoAbrirFiltros(2)).toBe('Abrir os filtros (2 ativos)');
    });
  });
});
