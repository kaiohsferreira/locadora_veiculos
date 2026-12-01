import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  MENSAGEM_FROTA_EDITAR,
  MENSAGEM_FROTA_MENU_TITULO,
  mensagemFrotaEditarDoVeiculo,
  mensagemFrotaMenuDoVeiculo,
} from '@/lib/mensagens';
import type { VeiculoRetorno } from '@/types/veiculos';
import { TabelaListagemVeiculos } from './TabelaListagemVeiculos';

// A tabela não chama a API: o cliente HTTP vira dublê (ele lê o navegador ao carregar, que não existe aqui).
vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));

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

type Parametros = Partial<Parameters<typeof TabelaListagemVeiculos>[0]>;

/** Padrão: com permissão de edição (o desenho de GESTOR_FROTA e ADMINISTRADOR), com a coluna de ações. */
function renderizar(parcial: Parametros = {}): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <TabelaListagemVeiculos itens={[VEICULO]} carregando={false} vazio={<p>vazio da tela</p>} podeEditar {...parcial} />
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

describe('TabelaListagemVeiculos: colunas do desenho 12', () => {
  it('traz as seis colunas com os textos do desenho', () => {
    const marcado = renderizar();

    for (const titulo of [
      'Identificação / Placa',
      'Modelo &amp; Especificação',
      'Categoria',
      'Odômetro',
      'Status Operacional',
      'Ações',
    ]) {
      expect(marcado).toContain(titulo);
    }
    expect(marcado.match(/<th[^>]*scope="col"/g)?.length).toBe(6);
  });

  it('não tem olho (Ver detalhes), caixa de seleção, pátio, câmbio nem motor', () => {
    const marcado = renderizar();

    expect(marcado).not.toContain('Ver Detalhes');
    expect(marcado).not.toContain('>visibility<');
    expect(marcado).not.toContain('check_box_outline_blank');
    expect(marcado.toLowerCase()).not.toContain('pátio');
    expect(marcado).not.toContain('Km Atual &amp; Motor');
  });

  it('a coluna de ações fica por último e não some (tem nowrap e alinhamento à direita)', () => {
    const marcado = renderizar();

    expect(marcado).toMatch(/<th[^>]*text-right[^>]*>Ações<\/th>/);
    expect(marcado).toMatch(/<th[^>]*whitespace-nowrap[^>]*text-right[^>]*>Ações<\/th>/);
  });
});

describe('TabelaListagemVeiculos: dados da linha', () => {
  it('placa no emblema, modelo com marca, ano e chassi abreviado, categoria, km e situação', () => {
    const marcado = renderizar();

    expect(marcado).toContain('BRA2E19');
    expect(marcado).toContain('Fiat Argo Drive 1.0');
    expect(marcado).toContain('2024 • Chassi: 9BD12...9102');
    expect(marcado).toContain('Grupo B');
    expect(marcado).toContain('24.850 km');
    expect(marcado).toContain('Disponível');
  });

  it('o chassi inteiro fica no title da linha do chassi (e não aparece no texto visível)', () => {
    const marcado = renderizar();

    expect(marcado).toContain('title="9BD1237A8P849102"');
    expect(marcado).not.toContain('>9BD1237A8P849102<');
  });

  it('a capa sem foto mostra o ícone de carro (sem url)', () => {
    const marcado = renderizar();

    expect(marcado).toContain('directions_car');
  });

  it('situação em manutenção usa o texto do status do projeto', () => {
    const marcado = renderizar({ itens: [{ ...VEICULO, status: 'MANUTENCAO' }] });

    expect(marcado).toContain('Em manutenção');
  });
});

describe('TabelaListagemVeiculos: ações da linha', () => {
  it('com permissão (Z8), o lápis abre o cadastro do veículo, com nome acessível pela placa', () => {
    const marcado = renderizar({ podeEditar: true });

    expect(marcado).toContain('href="/back-office/frota/veiculos/7/editar"');
    expect(marcado).toContain('aria-label="Editar veículo BRA2E19"');
    expect(marcado).toContain('title="Editar"');
  });

  it('sem permissão de edição (Z8), a linha não tem o lápis nem o link de edição; os dados seguem na linha', () => {
    const marcado = renderizar({ podeEditar: false });

    expect(marcado).not.toContain('/editar');
    expect(marcado).not.toContain('title="Editar"');
    expect(marcado).toContain('Fiat Argo Drive 1.0');
  });

  it('sem o menu (quem não pode trocar status), a linha tem só o lápis e nenhum menu', () => {
    const marcado = renderizar({ podeEditar: true });

    expect(marcado).not.toContain('Menu operacional do veículo');
    expect(marcado).not.toContain('title="Menu Operacional"');
    expect(marcado).toContain('href="/back-office/frota/veiculos/7/editar"');
  });

  it('com o menu (quem pode trocar status), cada linha tem o botão de três pontos com o nome da placa', () => {
    const marcado = renderizar({ podeEditar: true, acoesStatus: { idEmAndamento: null, aoEscolher: () => undefined } });

    expect(marcado).toContain('aria-label="Menu operacional do veículo BRA2E19"');
    expect(marcado).toContain('title="Menu Operacional"');
    expect(marcado.indexOf('title="Editar"')).toBeLessThan(marcado.indexOf('title="Menu Operacional"'));
  });
});

describe('TabelaListagemVeiculos: coluna de ações (sem permissão, some inteira)', () => {
  it('sem permissão nenhuma, não existe o cabeçalho Ações e cada linha tem o mesmo número de células que o cabeçalho', () => {
    const marcado = renderizar({ podeEditar: false });

    expect(marcado).not.toContain('Ações');
    expect(cabecalhos(marcado)).toBe(5);
    expect(celulasDoCorpo(marcado)).toEqual([5]);
  });

  it('sem permissão, a linha de esqueleto e o estado vazio acompanham as 5 colunas', () => {
    const carregando = renderizar({ podeEditar: false, itens: [], carregando: true });
    const vazio = renderizar({ podeEditar: false, itens: [] });

    expect(carregando.match(/animate-pulse/g)?.length).toBe(5 * 5);
    expect(celulasDoCorpo(carregando)).toEqual([5, 5, 5, 5, 5]);
    expect(vazio).toContain('colSpan="5"');
  });

  it('com permissão de edição, o cabeçalho Ações existe e cada linha tem as 6 células', () => {
    const marcado = renderizar({ podeEditar: true });

    expect(marcado).toContain('Ações');
    expect(cabecalhos(marcado)).toBe(6);
    expect(celulasDoCorpo(marcado)).toEqual([6]);
  });

  it('só com o menu de troca de status (sem permissão de edição), o cabeçalho Ações existe e cada linha tem as 6 células', () => {
    const marcado = renderizar({ podeEditar: false, acoesStatus: { idEmAndamento: null, aoEscolher: () => undefined } });

    expect(marcado).toContain('Ações');
    expect(cabecalhos(marcado)).toBe(6);
    expect(celulasDoCorpo(marcado)).toEqual([6]);
  });

  it('sem permissão de edição, com o menu: a coluna de ações e o menu existem, e o botão de editar (lápis) não existe', () => {
    const marcado = renderizar({ podeEditar: false, acoesStatus: { idEmAndamento: null, aoEscolher: () => undefined } });

    expect(marcado).toContain('Ações');
    expect(marcado).toContain(`title="${MENSAGEM_FROTA_MENU_TITULO}"`);
    expect(marcado).toContain(`aria-label="${mensagemFrotaMenuDoVeiculo('BRA2E19')}"`);
    expect(marcado).not.toContain(`title="${MENSAGEM_FROTA_EDITAR}"`);
    expect(marcado).not.toContain(`aria-label="${mensagemFrotaEditarDoVeiculo('BRA2E19')}"`);
    expect(marcado).not.toContain('/editar');
  });
});

describe('TabelaListagemVeiculos: estados', () => {
  it('carregando: linhas de esqueleto e aria-busy', () => {
    const marcado = renderizar({ carregando: true, itens: [] });

    expect(marcado).toContain('aria-busy="true"');
    expect(marcado).not.toContain('Fiat Argo');
  });

  it('vazio: mostra o conteúdo de vazio na linha', () => {
    const marcado = renderizar({ itens: [] });

    expect(marcado).toContain('vazio da tela');
  });
});
