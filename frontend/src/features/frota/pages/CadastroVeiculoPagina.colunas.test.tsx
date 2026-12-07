import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AvisoProvider } from '@/components/ui';
import { useCadastrarVeiculo } from '@/features/frota/hooks/useCadastrarVeiculo';
import { useCategorias } from '@/features/frota/hooks/useCategorias';
import { useEditarVeiculo } from '@/features/frota/hooks/useEditarVeiculo';
import { useRascunhoVeiculo } from '@/features/frota/hooks/useRascunhoVeiculo';
import { useVeiculo } from '@/features/frota/hooks/useVeiculo';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';
import type { VeiculoRetorno } from '@/types/veiculos';
import CadastroVeiculoPagina from './CadastroVeiculoPagina';

// Nenhum teste chama a API: os hooks de dados viram dublês. As fotos são trocadas por um bloco vazio (o seu teste é outro).
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));
vi.mock('@/features/frota/hooks/useCategorias', () => ({ useCategorias: vi.fn() }));
vi.mock('@/features/frota/hooks/useVeiculo', () => ({ useVeiculo: vi.fn() }));
vi.mock('@/features/frota/hooks/useCadastrarVeiculo', () => ({ useCadastrarVeiculo: vi.fn() }));
vi.mock('@/features/frota/hooks/useEditarVeiculo', () => ({ useEditarVeiculo: vi.fn() }));
vi.mock('@/features/frota/hooks/useRascunhoVeiculo', () => ({ useRascunhoVeiculo: vi.fn() }));
vi.mock('@/features/frota/componentes/BlocoFotosVeiculo', () => ({ BlocoFotosVeiculo: () => null }));
// O cargo da sessão de teste decide cadastro, edição ou leitura (a página lê as permissões desta sessão).
const sessaoCargo = vi.hoisted(() => ({ cargo: 'GESTOR_FROTA' as CargoFuncionario | null }));
vi.mock('@/routes/autenticacao/usePermissoes', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/routes/autenticacao/usePermissoes')>();
  return {
    ...original,
    usePermissoes: () => ({ cargo: sessaoCargo.cargo, ehAdministrador: false, podeVerValores: false, ehEquipeSuporte: false, somenteConsulta: false }),
  };
});

type Categorias = ReturnType<typeof useCategorias>;
type Veiculo = ReturnType<typeof useVeiculo>;
type Cadastro = ReturnType<typeof useCadastrarVeiculo>;
type Edicao = ReturnType<typeof useEditarVeiculo>;
type Rascunho = ReturnType<typeof useRascunhoVeiculo>;

const CAMINHO_EDICAO = CAMINHOS.frotaEditarVeiculo.replace(':idVeiculo', '12');

const VEICULO: VeiculoRetorno = {
  idVeiculo: 12,
  idCategoria: 1,
  categoriaNome: 'Grupo B',
  placa: 'BRA2E19',
  chassi: '9BD1237A8P8491021',
  renavam: '00984521360',
  marca: 'Fiat',
  modelo: 'Argo Drive 1.0',
  anoFabricacao: 2023,
  anoModelo: 2024,
  cor: 'Prata',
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

interface CasoColunas {
  modo: string;
  caminho: string;
  cargo: CargoFuncionario;
  edicaoComDados: boolean;
}

const CASOS: readonly CasoColunas[] = [
  { modo: 'cadastro', caminho: CAMINHOS.frotaNovoVeiculo, cargo: 'GESTOR_FROTA', edicaoComDados: false },
  { modo: 'edição', caminho: CAMINHO_EDICAO, cargo: 'GESTOR_FROTA', edicaoComDados: true },
  { modo: 'leitura', caminho: CAMINHO_EDICAO, cargo: 'ATENDENTE', edicaoComDados: true },
];

function categoriasPadrao(): Categorias {
  return {
    data: {
      itens: [{ idCategoria: 1, nome: 'Grupo B', descricao: 'Econômico', valorDiariaBase: 90, valorDiariaBaseStr: 'R$ 90,00' }],
      total: 1,
      pagina: 1,
      tamanhoPagina: 100,
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as Categorias;
}

function veiculoSemDados(): Veiculo {
  return { data: undefined, isPending: true, isError: false, error: null, refetch: vi.fn() } as unknown as Veiculo;
}

function veiculoComDados(): Veiculo {
  return { data: VEICULO, isPending: false, isError: false, error: null, refetch: vi.fn() } as unknown as Veiculo;
}

function cadastroParado(): Cadastro {
  return { mutate: vi.fn(), isPending: false } as unknown as Cadastro;
}

function edicaoParada(): Edicao {
  return { mutate: vi.fn(), isPending: false } as unknown as Edicao;
}

function rascunhoSem(): Rascunho {
  return { rascunhoInicial: null, salvar: vi.fn(() => true), apagar: vi.fn() };
}

/** Lista de classes como palavras. */
function palavras(classe: string | undefined): string[] {
  return (classe ?? '').split(' ').filter(Boolean);
}

/** Classes da primeira abertura da tag cujas classes passam no critério. */
function classesDaTag(html: string, tag: string, criterio: (classes: string[]) => boolean): string[] | undefined {
  const aberturas = html.match(new RegExp(`<${tag}\\b[^>]*>`, 'g')) ?? [];
  for (const abertura of aberturas) {
    const classes = palavras(/class="([^"]*)"/.exec(abertura)?.[1]);
    if (criterio(classes)) return classes;
  }
  return undefined;
}

/** Posição da primeira abertura da tag cujas classes passam no critério, ou -1. */
function posicaoDaTag(html: string, tag: string, criterio: (classes: string[]) => boolean): number {
  const padrao = new RegExp(`<${tag}\\b[^>]*>`, 'g');
  let achou = padrao.exec(html);
  while (achou !== null) {
    const classes = palavras(/class="([^"]*)"/.exec(achou[0])?.[1]);
    if (criterio(classes)) return achou.index;
    achou = padrao.exec(html);
  }
  return -1;
}

/** Renderiza a página na rota dada, com os mesmos provedores que a aplicação usa nas telas. */
function renderizar(caminho: string): string {
  const cliente = new QueryClient();
  return renderToStaticMarkup(
    <QueryClientProvider client={cliente}>
      <AvisoProvider>
        <MemoryRouter initialEntries={[caminho]}>
          <Routes>
            <Route path={CAMINHOS.frotaEditarVeiculo} element={<CadastroVeiculoPagina />} />
            <Route path={CAMINHOS.frotaNovoVeiculo} element={<CadastroVeiculoPagina />} />
          </Routes>
        </MemoryRouter>
      </AvisoProvider>
    </QueryClientProvider>,
  );
}

describe('CadastroVeiculoPagina: uma coluna de 1024 a 1279 px e duas a partir de 1280 px', () => {
  beforeEach(() => {
    vi.mocked(useCategorias).mockReturnValue(categoriasPadrao());
    vi.mocked(useCadastrarVeiculo).mockReturnValue(cadastroParado());
    vi.mocked(useEditarVeiculo).mockReturnValue(edicaoParada());
    vi.mocked(useRascunhoVeiculo).mockReturnValue(rascunhoSem());
  });

  it.each(CASOS)('$modo: a grade da página começa em xl (sem lg:grid-cols-12) e o formulário e as fotos em xl', ({ caminho, cargo, edicaoComDados }) => {
    sessaoCargo.cargo = cargo;
    vi.mocked(useVeiculo).mockReturnValue(edicaoComDados ? veiculoComDados() : veiculoSemDados());
    const html = renderizar(caminho);

    const grade = classesDaTag(html, 'div', (classes) => classes.includes('gap-8') && classes.includes('pb-8'));
    expect(grade).toEqual(expect.arrayContaining(['grid', 'grid-cols-1', 'gap-8', 'xl:grid-cols-12']));
    expect(grade).not.toContain('lg:grid-cols-12');

    const formulario = classesDaTag(html, 'form', () => true);
    expect(formulario).toContain('xl:col-span-8');
    expect(formulario).not.toContain('lg:col-span-8');

    const fotos = classesDaTag(html, 'div', (classes) => classes.includes('gap-6') && classes.some((classe) => classe.endsWith('col-span-4')));
    expect(fotos).toContain('xl:col-span-4');
    expect(fotos).not.toContain('lg:col-span-4');
  });

  it.each(CASOS)('$modo: no HTML o formulário vem antes da coluna das fotos, e a coluna fica fora do formulário', ({ caminho, cargo, edicaoComDados }) => {
    sessaoCargo.cargo = cargo;
    vi.mocked(useVeiculo).mockReturnValue(edicaoComDados ? veiculoComDados() : veiculoSemDados());
    const html = renderizar(caminho);

    const posicaoFormulario = html.indexOf('<form');
    const fimFormulario = html.indexOf('</form>');
    const posicaoFotos = posicaoDaTag(html, 'div', (classes) => classes.includes('gap-6') && classes.includes('xl:col-span-4'));
    expect(posicaoFormulario).toBeGreaterThan(-1);
    expect(fimFormulario).toBeGreaterThan(posicaoFormulario);
    expect(posicaoFotos).toBeGreaterThan(-1);
    expect(posicaoFormulario).toBeLessThan(posicaoFotos);
    expect(posicaoFotos).toBeGreaterThan(fimFormulario);
  });
});
