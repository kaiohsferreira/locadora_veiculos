import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ImagemVeiculo } from '@/components/ui';
import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
import type { VeiculoRetorno } from '@/types/veiculos';
import { TabelaVeiculos, type TabelaVeiculosProps } from './TabelaVeiculos';

// A tabela não chama a API: o cliente HTTP vira dublê (ele lê o navegador ao carregar, que não existe aqui).
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

// A imagem da capa vira espião que repassa tudo ao componente real: dá para conferir o `aoFalhar` ligado à tabela.
vi.mock('@/components/ui', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/components/ui')>();
  return { ...original, ImagemVeiculo: vi.fn(original.ImagemVeiculo) };
});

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

/** Padrão: a tabela do painel, com o veículo 7 selecionado e sem ações (elas ficam no painel de detalhe). */
function renderizar(parcial: Partial<TabelaVeiculosProps> = {}): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <TabelaVeiculos
        itens={[VEICULO]}
        carregando={false}
        vazio={<p>vazio da tela</p>}
        idSelecionado={7}
        aoSelecionar={() => undefined}
        {...parcial}
      />
    </MemoryRouter>,
  );
}

/** Quantas células `<th>` o cabeçalho tem. */
function cabecalhos(marcado: string): number {
  return (marcado.match(/<th[\s>]/g) ?? []).length;
}

/** Quantas células `<td>` tem cada linha do corpo, na ordem. */
function celulasDoCorpo(marcado: string): number[] {
  const corpo = marcado.slice(marcado.indexOf('<tbody'));
  return corpo
    .split('<tr')
    .slice(1)
    .map((trecho) => (trecho.match(/<td[\s>]/g) ?? []).length);
}

describe('TabelaVeiculos: colunas (protótipo Frota, sem ações)', () => {
  it('traz as cinco colunas: veículo e grupo, placa, chassi e ano, km atual e status', () => {
    const marcado = renderizar();

    for (const titulo of ['Veículo e grupo', 'Placa', 'Chassi e ano', 'Km atual', 'Status']) {
      expect(marcado).toContain(titulo);
    }
    expect(cabecalhos(marcado)).toBe(5);
    expect(celulasDoCorpo(marcado)).toEqual([5]);
  });

  it('não tem coluna de ações, nem Detalhes, nem o menu de três pontos (ficam no painel de detalhe)', () => {
    const marcado = renderizar();

    expect(marcado).not.toContain('>Ações<');
    expect(marcado).not.toContain('>Detalhes<');
    expect(marcado).not.toContain('more_vert');
    expect(marcado).not.toContain('Menu operacional do veículo');
  });

  it('o cabeçalho tem escopo de coluna e a tabela tem legenda para leitor de tela', () => {
    const marcado = renderizar();

    expect(marcado.match(/<th[^>]*scope="col"/g)?.length).toBe(5);
    expect(marcado).toContain('<caption class="sr-only">Veículos da frota</caption>');
  });

  it('com a coluna de locadora (só a equipe da plataforma), ela vem depois da placa e a linha tem uma célula a mais', () => {
    const marcado = renderizar({ mostrarLocadora: true });

    expect(marcado).toContain(MENSAGEM_CONSULTA_ROTULO_LOCADORA);
    expect(celulasDoCorpo(marcado)).toEqual([6]);
    expect(marcado.indexOf(MENSAGEM_CONSULTA_ROTULO_LOCADORA)).toBeLessThan(marcado.indexOf('Chassi e ano'));
  });
});

describe('TabelaVeiculos: dados da linha', () => {
  it('mostra marca e modelo, a categoria, a placa no componente de placa, o chassi com os anos, o km e a situação', () => {
    const marcado = renderizar();

    expect(marcado).toContain('Fiat Argo Drive 1.0');
    expect(marcado).toContain('Grupo B');
    expect(marcado).toContain('BRA2E19');
    expect(marcado).toContain('9BD1237A8P849102');
    expect(marcado).toContain('2023 / 2024');
    expect(marcado).toContain('24.850 km');
    expect(marcado).toContain('Disponível');
  });

  it('a descrição da categoria (da lista de categorias) aparece ao lado do grupo', () => {
    const marcado = renderizar({
      categorias: [
        { idCategoria: 2, nome: 'Grupo B', descricao: 'Hatch Econômico', valorDiariaBase: 150, valorDiariaBaseStr: 'R$ 150,00' },
      ],
    });

    expect(marcado).toContain('Hatch Econômico');
  });

  it('sem a categoria na lista, a linha mostra só o grupo (nenhuma descrição inventada)', () => {
    const marcado = renderizar({ categorias: [] });

    expect(marcado).toContain('Grupo B');
    expect(marcado).not.toContain('Hatch');
  });

  it('a situação em manutenção usa o rótulo da frota', () => {
    const marcado = renderizar({ itens: [{ ...VEICULO, status: 'MANUTENCAO' }] });

    expect(marcado).toContain('Em manutenção');
  });
});

describe('TabelaVeiculos: seleção de linha (o nome do veículo é o botão)', () => {
  it('o nome do veículo é um botão com aria-pressed: marcado quando é o selecionado', () => {
    const marcado = renderizar({ idSelecionado: 7 });

    expect(marcado).toMatch(/<button[^>]*aria-pressed="true"[^>]*>Fiat Argo Drive 1\.0<\/button>/);
  });

  it('veículo que não é o selecionado vem com aria-pressed falso', () => {
    const marcado = renderizar({ idSelecionado: 99 });

    expect(marcado).toMatch(/<button[^>]*aria-pressed="false"[^>]*>Fiat Argo Drive 1\.0<\/button>/);
  });

  it('a linha selecionada leva o fundo cinza do protótipo', () => {
    const marcado = renderizar({ idSelecionado: 7 });

    expect(marcado).toMatch(/<tr class="[^"]*bg-cinza-medio[^"]*">/);
  });
});

describe('TabelaVeiculos: capa com e sem foto', () => {
  it('com capa, a imagem usa a URL da capa', () => {
    const marcado = renderizar({
      itens: [{ ...VEICULO, fotoCapa: { url: 'https://arquivos.exemplo/capa.jpg', urlMiniatura: null, expiraEm: '2026-11-19T12:00:00Z' } }],
    });

    expect(marcado).toContain('src="https://arquivos.exemplo/capa.jpg"');
    expect(marcado).toContain('alt="Foto do veículo Fiat Argo Drive 1.0"');
  });

  it('sem capa (ou com a foto sem arquivo), mostra o ícone de carro e nenhuma imagem', () => {
    const marcado = renderizar();

    expect(marcado).not.toContain('<img');
    expect(marcado).toContain('directions_car');
  });

  it('foto com falha: a tabela liga a falha da capa ao callback da tela (que refaz a consulta)', () => {
    const aoFalharFotoCapa = vi.fn();
    vi.mocked(ImagemVeiculo).mockClear();
    renderizar({ aoFalharFotoCapa });

    const props = vi.mocked(ImagemVeiculo).mock.calls[0]?.[0];
    expect(props?.aoFalhar).toBeTypeOf('function');
    props?.aoFalhar?.();
    expect(aoFalharFotoCapa).toHaveBeenCalledTimes(1);
  });
});

describe('TabelaVeiculos: estados', () => {
  it('carregando: linhas de esqueleto nas cinco colunas, sem dados e sem o vazio', () => {
    const marcado = renderizar({ itens: [], carregando: true });

    expect(marcado).toContain('aria-busy="true"');
    expect(marcado).not.toContain('vazio da tela');
    expect(marcado).not.toContain('Fiat Argo');
    expect(celulasDoCorpo(marcado)).toEqual([5, 5, 5, 5, 5]);
  });

  it('sem linhas (e sem carregar): mostra o vazio da tela, ocupando as cinco colunas', () => {
    const marcado = renderizar({ itens: [] });

    expect(marcado).toContain('vazio da tela');
    expect(marcado).toContain('colSpan="5"');
  });
});
