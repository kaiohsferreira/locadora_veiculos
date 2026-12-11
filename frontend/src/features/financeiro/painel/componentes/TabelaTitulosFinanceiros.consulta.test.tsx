import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_CONSULTA_LOCADORA_DESATIVADA, MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { TituloFinanceiro } from '@/types/painelFinanceiro';
import { TabelaTitulosFinanceiras } from './TabelaTitulosFinanceiros';

function titulo(parcial: Partial<TituloFinanceiro>): TituloFinanceiro {
  return {
    idPagamento: 1,
    origem: 'LOCACAO',
    origemStr: 'Locação nº 12',
    tipo: 'DIARIA',
    tipoStr: 'Diária',
    clienteNome: 'Ana Souza',
    clienteCpfMascarado: null,
    valor: 350,
    valorStr: 'R$ 350,00',
    dataVencimentoStr: '20/11/2026',
    diasParaVencer: -10,
    situacao: 'ATRASADO',
    dataPagamentoStr: null,
    forma: null,
    podeDarBaixa: true,
    ...parcial,
  };
}

const OPCOES: readonly OpcaoLocadoraConsulta[] = [
  { idLocadora: 1, nomeFantasia: 'Rota Sul', cidade: 'Campinas', uf: 'SP', desativada: false },
  { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
];

const CABECALHOS_SEM_LOCADORA = ['Origem / contrato', 'Cliente / devedor', 'Tipo do lançamento', 'Valor bruto', 'Vencimento', 'Status', 'Ação direta'];

describe('TabelaTitulosFinanceiras: fora da equipe (sem locadoras e com ação), é a tabela de sempre', () => {
  it('mostra os sete cabeçalhos do desenho, sem a coluna Locadora', () => {
    const marcado = renderToStaticMarkup(
      <TabelaTitulosFinanceiras itens={[titulo({})]} carregando={false} aoDarBaixa={() => undefined} />,
    );

    for (const cabecalho of CABECALHOS_SEM_LOCADORA) expect(marcado).toContain(`>${cabecalho}</span>`);
    expect(marcado).not.toContain(`>${MENSAGEM_CONSULTA_ROTULO_LOCADORA}</span>`);
    expect(marcado).toContain('>Registrar pagamento</button>');
  });
});

describe('TabelaTitulosFinanceiras: equipe da plataforma (locadoras, sem ação)', () => {
  it('a coluna Locadora entra logo depois de Origem, e a Ação direta sai', () => {
    const marcado = renderToStaticMarkup(
      <TabelaTitulosFinanceiras itens={[titulo({})]} carregando={false} locadoras={{ opcoes: OPCOES }} />,
    );

    const posicoes = ['Origem / contrato', 'Locadora', 'Cliente / devedor', 'Valor bruto', 'Status'].map((c) =>
      marcado.indexOf(`>${c}</span>`),
    );
    for (let i = 1; i < posicoes.length; i += 1) expect(posicoes[i]).toBeGreaterThan(posicoes[i - 1]);
    expect(marcado).not.toContain('Ação direta');
    expect(marcado).not.toContain('Registrar pagamento');
  });

  it('a célula mostra o nome, a cidade/UF e a marca de desativada das opções', () => {
    const marcado = renderToStaticMarkup(
      <TabelaTitulosFinanceiras
        itens={[titulo({ idLocadora: 2, nomeLocadora: 'Velha Frota' })]}
        carregando={false}
        locadoras={{ opcoes: OPCOES }}
      />,
    );

    expect(marcado).toContain('>Velha Frota<');
    expect(marcado).toContain('Santos/SP');
    expect(marcado).toContain(MENSAGEM_CONSULTA_LOCADORA_DESATIVADA);
  });

  it('com as opções ainda carregando (undefined), o nome vem da própria linha, sem cidade', () => {
    const marcado = renderToStaticMarkup(
      <TabelaTitulosFinanceiras
        itens={[titulo({ idLocadora: 1, nomeLocadora: 'Rota Sul' })]}
        carregando={false}
        locadoras={{ opcoes: undefined }}
      />,
    );

    expect(marcado).toContain('>Rota Sul<');
    expect(marcado).not.toContain('Campinas');
  });

  it('linha sem locadora nenhuma deixa a célula vazia, sem quebrar a tabela', () => {
    const marcado = renderToStaticMarkup(
      <TabelaTitulosFinanceiras
        itens={[titulo({ idLocadora: null, nomeLocadora: null })]}
        carregando={false}
        locadoras={{ opcoes: OPCOES }}
      />,
    );

    expect(marcado).toContain('Locação nº 12');
    expect(marcado).toContain('Ana Souza');
  });

  it('o vazio ocupa as sete colunas (colSpan 7, sem ação) e o carregando mostra o aviso para leitor de tela', () => {
    const carregando = renderToStaticMarkup(
      <TabelaTitulosFinanceiras itens={[]} carregando locadoras={{ opcoes: OPCOES }} />,
    );
    const vazia = renderToStaticMarkup(<TabelaTitulosFinanceiras itens={[]} carregando={false} locadoras={{ opcoes: OPCOES }} />);

    expect(carregando).toContain('Carregando...');
    expect(vazia).toContain('colSpan="7"');
  });
});
