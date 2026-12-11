import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ManutencaoListaRetorno, ResumoManutencaoRetorno } from '@/types/manutencao';
import { mensagemManutencaoEncerrarTitulo } from '@/lib/mensagens';
import { BarraFiltrosManutencao } from './BarraFiltrosManutencao';
import { FaixaMetricasManutencao } from './FaixaMetricasManutencao';
import { RodapeOrdensManutencao } from './RodapeOrdensManutencao';
import { TabelaOrdensManutencao } from './TabelaOrdensManutencao';

const TEXTOS_CORTADOS = [
  'Aguardando Peças',
  'Aguard. Peças',
  'Aprovação Pendente',
  'Colunas',
  'Exportar Relatório',
  'Visualizar Laudo',
  'Editar OS',
  'Arquivar',
  'Notificar Oficina',
  'Garantia / Troca de Injetor',
  'Box 04',
  '(Previsão)',
  '(Atrasado)',
  'Saída Estimada',
  'Oficina Credenciada',
  'Acompanhamento em tempo real',
];

const ORDEM_ABERTA: ManutencaoListaRetorno = {
  idManutencao: 8841,
  idVeiculo: 7,
  placa: 'PUL2C55',
  marca: 'Fiat',
  modelo: 'Pulse Drive 1.3',
  fotoCapa: null,
  erroFotoCapa: null,
  tipo: 'PREVENTIVA',
  dataEntrada: '2026-11-12',
  dataEntradaStr: '12/11/2026',
  dataSaida: null,
  dataSaidaStr: '',
  kmRegistrado: 30120,
  oficina: 'Oficina Central AutoVia CGH',
  descricao: 'Revisão dos 30 mil km',
  custo: null,
  custoStr: '',
  aberta: true,
};

const ORDEM_ENCERRADA: ManutencaoListaRetorno = {
  ...ORDEM_ABERTA,
  idManutencao: 8839,
  placa: 'RNG8B42',
  modelo: 'Renegade Sport',
  tipo: 'CORRETIVA',
  dataSaida: '2026-11-15',
  dataSaidaStr: '15/11/2026',
  oficina: 'Concessionária Jeep Dahruj',
  descricao: null,
  custo: 1450,
  custoStr: 'R$ 1.450,00',
  aberta: false,
};

const ACOES_TABELA = { aoFalharFotoCapa: vi.fn(), aoEncerrar: vi.fn() };

describe('FaixaMetricasManutencao', () => {
  const resumo: ResumoManutencaoRetorno = {
    ordensAbertas: 18,
    periodoInicio: '2026-11-01',
    periodoInicioStr: '01/11/2026',
    periodoFim: '2026-11-30',
    periodoFimStr: '30/11/2026',
    custoPeriodo: 48920,
    custoPeriodoStr: 'R$ 48.920,00',
  };

  it('com dados: uma frase com as ordens ativas no plural e o custo do mês em reais', () => {
    const marcado = renderToStaticMarkup(
      <FaixaMetricasManutencao carregando={false} erro={false} tentando={false} resumo={resumo} aoTentarNovamente={vi.fn()} />,
    );

    expect(marcado).toContain('18 ordens');
    expect(marcado).toContain('ativas');
    expect(marcado).toContain('de custo no mês');
    expect(marcado).toContain('48.920,00');
  });

  it('uma ordem usa o singular', () => {
    const marcado = renderToStaticMarkup(
      <FaixaMetricasManutencao
        carregando={false}
        erro={false}
        tentando={false}
        resumo={{ ...resumo, ordensAbertas: 1 }}
        aoTentarNovamente={vi.fn()}
      />,
    );

    expect(marcado).toContain('1 ordem<');
    expect(marcado).toContain('ativa,');
  });

  it('erro: a mensagem e Tentar de novo no lugar dos dois valores', () => {
    const marcado = renderToStaticMarkup(
      <FaixaMetricasManutencao carregando={false} erro tentando={false} resumo={undefined} aoTentarNovamente={vi.fn()} />,
    );

    expect(marcado).toContain('Não foi possível carregar o resumo da manutenção.');
    expect(marcado).toContain('Tentar de novo');
    expect(marcado).not.toContain('de custo no mês');
  });

  it('carregando: sem valores', () => {
    const marcado = renderToStaticMarkup(
      <FaixaMetricasManutencao carregando erro={false} tentando={false} resumo={undefined} aoTentarNovamente={vi.fn()} />,
    );

    expect(marcado).not.toContain('R$');
    expect(marcado).not.toContain('de custo no mês');
  });
});

describe('BarraFiltrosManutencao', () => {
  const base = {
    busca: '',
    aoMudarBusca: vi.fn(),
    tipo: '' as const,
    aoMudarTipo: vi.fn(),
    situacao: '' as const,
    aoMudarSituacao: vi.fn(),
    podeLimpar: false,
    aoLimpar: vi.fn(),
    aoAtualizar: vi.fn(),
    atualizando: false,
  };

  it('tem a busca, o grupo de tipo (Todas, Preventiva, Corretiva), o status e Atualizar', () => {
    const marcado = renderToStaticMarkup(<BarraFiltrosManutencao {...base} />);

    expect(marcado).toContain('Buscar por placa, modelo ou código OS');
    for (const rotulo of ['Todas', 'Preventiva', 'Corretiva', 'Todos os status', 'Em execução', 'Concluída']) {
      expect(marcado).toContain(rotulo);
    }
    expect(marcado).toContain('aria-label="Atualizar"');
  });

  it('o tipo marca o botão ativo com aria-pressed (só ele)', () => {
    const marcado = renderToStaticMarkup(<BarraFiltrosManutencao {...base} tipo="CORRETIVA" />);

    expect(marcado).toMatch(/aria-pressed="true"[^>]*>\s*<span>Corretiva<\/span>/);
    expect(marcado).toMatch(/aria-pressed="false"[^>]*>\s*<span>Todas<\/span>/);
  });

  it('Limpar filtros só aparece quando há filtro', () => {
    expect(renderToStaticMarkup(<BarraFiltrosManutencao {...base} />)).not.toContain('Limpar filtros');
    expect(renderToStaticMarkup(<BarraFiltrosManutencao {...base} podeLimpar />)).toContain('Limpar filtros');
  });

  it('não tem os controles cortados pelo P7', () => {
    const marcado = renderToStaticMarkup(<BarraFiltrosManutencao {...base} />);

    expect(marcado).not.toContain('Colunas');
    expect(marcado).not.toContain('Aguardando Peças');
    expect(marcado).not.toContain('Aprovação Pendente');
  });

  it('usa só tokens do tema, sem as cores antigas', () => {
    const marcado = renderToStaticMarkup(<BarraFiltrosManutencao {...base} />);

    expect(marcado).not.toMatch(/steel|navy/);
    expect(marcado).not.toContain('font-tabular');
  });
});

describe('TabelaOrdensManutencao', () => {
  it('mostra as colunas do protótipo, a placa, a OS e as datas', () => {
    const marcado = renderToStaticMarkup(
      <TabelaOrdensManutencao itens={[ORDEM_ABERTA]} carregando={false} vazio={null} {...ACOES_TABELA} />,
    );

    for (const titulo of ['Veículo e placa', 'Tipo', 'Entrada', 'Saída', 'Oficina', 'Custo total', 'Status', 'Ações']) {
      expect(marcado).toContain(`>${titulo}<`);
    }
    expect(marcado).toContain('Fiat Pulse Drive 1.3');
    expect(marcado).toContain('PUL2C55');
    expect(marcado).toContain('OS #8841');
    expect(marcado).toContain('12/11/2026');
  });

  it('ordem aberta: Em execução, Em aberto no custo e na saída, e o botão Encerrar ordem', () => {
    const marcado = renderToStaticMarkup(
      <TabelaOrdensManutencao itens={[ORDEM_ABERTA]} carregando={false} vazio={null} {...ACOES_TABELA} />,
    );

    expect(marcado).toContain('Em execução');
    expect(marcado).toContain('Em aberto');
    expect(marcado).toContain('>Encerrar ordem<');
    expect(marcado).toContain(`aria-label="${mensagemManutencaoEncerrarTitulo(8841)}"`);
  });

  it('ordem encerrada: Concluída, data de saída, custo formatado e sem Encerrar ordem', () => {
    const marcado = renderToStaticMarkup(
      <TabelaOrdensManutencao itens={[ORDEM_ENCERRADA]} carregando={false} vazio={null} {...ACOES_TABELA} />,
    );

    expect(marcado).toContain('Concluída');
    expect(marcado).toContain('15/11/2026');
    expect(marcado).toContain('1.450,00');
    expect(marcado).not.toContain('Encerrar ordem');
  });

  it('a descrição da ordem aparece embaixo da oficina (quando há)', () => {
    const marcado = renderToStaticMarkup(
      <TabelaOrdensManutencao itens={[ORDEM_ABERTA]} carregando={false} vazio={null} {...ACOES_TABELA} />,
    );

    expect(marcado).toContain('Revisão dos 30 mil km');
  });

  it('nenhum texto cortado pelo P7 aparece', () => {
    const marcado = renderToStaticMarkup(
      <TabelaOrdensManutencao itens={[ORDEM_ABERTA, ORDEM_ENCERRADA]} carregando={false} vazio={null} {...ACOES_TABELA} />,
    );

    for (const texto of TEXTOS_CORTADOS) expect(marcado).not.toContain(texto);
  });

  it('a tabela tem rolagem própria no bloco e a coluna do veículo é a linha de cabeçalho (scope row)', () => {
    const marcado = renderToStaticMarkup(
      <TabelaOrdensManutencao itens={[ORDEM_ABERTA]} carregando={false} vazio={null} {...ACOES_TABELA} />,
    );

    expect(marcado).toContain('overflow-x-auto');
    expect(marcado).toContain('<th scope="row"');
    expect(marcado).toMatch(/<th scope="col"/);
    expect(marcado).not.toMatch(/steel|navy/);
  });

  it('nenhum uso de font-tabular: a classe não existe no tema e não faz nada', () => {
    const marcado = renderToStaticMarkup(
      <TabelaOrdensManutencao itens={[ORDEM_ABERTA, ORDEM_ENCERRADA]} carregando={false} vazio={null} {...ACOES_TABELA} />,
    );

    expect(marcado).not.toContain('font-tabular');
    expect(marcado).toContain('text-corpo-denso font-medium');
  });

  it('carregando: linhas de esqueleto e aria-busy', () => {
    const marcado = renderToStaticMarkup(<TabelaOrdensManutencao itens={[]} carregando vazio={null} {...ACOES_TABELA} />);

    expect(marcado).toContain('aria-busy="true"');
    expect(marcado).not.toContain('OS #');
  });

  it('sem linhas, mostra o estado vazio que a página passa', () => {
    const marcado = renderToStaticMarkup(
      <TabelaOrdensManutencao itens={[]} carregando={false} vazio={<p>Nenhuma ordem de manutenção encontrada.</p>} {...ACOES_TABELA} />,
    );

    expect(marcado).toContain('Nenhuma ordem de manutenção encontrada.');
  });
});

describe('RodapeOrdensManutencao', () => {
  it('oferece 10, 20 e 50 linhas, com a escolhida, e o resumo com ordens de serviço', () => {
    const marcado = renderToStaticMarkup(
      <RodapeOrdensManutencao
        pagina={1}
        tamanhoPagina={20}
        total={58}
        desabilitada={false}
        aoMudarPagina={vi.fn()}
        aoMudarLinhas={vi.fn()}
      />,
    );

    expect(marcado).toContain('Linhas por página:');
    expect(marcado).toContain('ordens de serviço');
    expect(marcado).toMatch(/<option value="10"[^>]*>10<\/option>/);
    expect(marcado).toMatch(/<option value="20"[^>]*>20<\/option>/);
    expect(marcado).toMatch(/<option value="50"[^>]*>50<\/option>/);
    expect(marcado).toMatch(/<option value="20" selected="">20<\/option>/);
    expect(marcado).not.toContain('value="100"');
    expect(marcado).not.toContain('value="25"');
  });
});
