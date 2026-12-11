import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MENSAGEM_CUSTO_ERRO_ATUALIZAR,
  MENSAGEM_CUSTO_ERRO_CARTOES,
  MENSAGEM_CUSTO_TENTAR_NOVAMENTE,
} from '@/lib/mensagensCustoResultadoFrota';
import { MENSAGEM_CARREGANDO } from '@/lib/mensagens';
import { CartoesCustoResultado } from './CartoesCustoResultado';
import { RESULTADO_ADMIN, RESULTADO_GESTOR, RESULTADO_VAZIO_ADMIN } from './fixturasCustoResultado';

function renderizar(props: Partial<Parameters<typeof CartoesCustoResultado>[0]> = {}): string {
  return renderToStaticMarkup(
    <CartoesCustoResultado
      dados={undefined}
      mensagemErro={null}
      atualizacaoFalhou={false}
      tentando={false}
      aoTentarNovamente={vi.fn()}
      {...props}
    />,
  );
}

describe('CartoesCustoResultado (estados)', () => {
  it('carregando: esqueleto ocupado, com o texto para leitor de tela e nenhum valor', () => {
    const marcado = renderizar();
    expect(marcado).toContain('aria-busy="true"');
    expect(marcado).toContain(MENSAGEM_CARREGANDO);
    expect(marcado).not.toContain('R$');
    expect(marcado).not.toContain('Faturamento');
  });

  it('erro sem números: a mensagem, o título e o botão Tentar novamente, sem valores', () => {
    const marcado = renderizar({ mensagemErro: 'Não foi possível conectar ao servidor.' });
    expect(marcado).toContain(MENSAGEM_CUSTO_ERRO_CARTOES);
    expect(marcado).toContain('Não foi possível conectar ao servidor.');
    expect(marcado).toContain(MENSAGEM_CUSTO_TENTAR_NOVAMENTE);
    expect(marcado).not.toContain('R$');
  });

  it('atualização que falhou: o TEXTO do aviso aparece como alerta e os números continuam na tela', () => {
    const marcado = renderizar({ dados: RESULTADO_ADMIN, atualizacaoFalhou: true });
    expect(marcado).toContain(MENSAGEM_CUSTO_ERRO_ATUALIZAR);
    expect(marcado).toContain('role="alert"');
    expect(marcado).toContain('R$ 1.842.650,00');
  });

  it('sem atualização que falhou, o texto do aviso não aparece', () => {
    expect(renderizar({ dados: RESULTADO_ADMIN })).not.toContain(MENSAGEM_CUSTO_ERRO_ATUALIZAR);
  });
});

describe('CartoesCustoResultado (livro do período, administrador)', () => {
  const marcado = renderizar({ dados: RESULTADO_ADMIN });

  it('o título é "Resultado de DE a ATE" com as datas prontas do servidor', () => {
    expect(marcado).toContain('Resultado de 01/11/2026 a 30/11/2026');
  });

  it('o livro traz faturamento, locações e seminovos, custo com preventiva e corretiva', () => {
    for (const valor of ['R$ 1.842.650,00', 'R$ 1.280.400,00', 'R$ 562.250,00', 'R$ 142.800,00', 'R$ 81.300,00', 'R$ 61.500,00']) {
      expect(marcado).toContain(valor);
    }
    for (const rotulo of ['Faturamento', 'Locações', 'Seminovos', 'Custo de manutenção da frota', 'Preventiva', 'Corretiva']) {
      expect(marcado).toContain(rotulo);
    }
  });

  it('o total "Faturamento menos manutenção" é faturamento menos custo total, em reais', () => {
    expect(marcado).toContain('Faturamento menos manutenção');
    // O Intl do pt-BR põe espaço não separável depois de "R$": confere-se o número formatado.
    expect(marcado).toContain('1.699.850,00');
  });

  it('a frase da variação cita o percentual, o sentido e o período anterior com o valor', () => {
    expect(marcado).toContain('Faturamento 14,2% acima do período de 02/10/2026 a 31/10/2026 (R$ 1.613.500,00).');
    expect(marcado).not.toContain('vs. 02/10/2026');
  });

  it('a frase do consumo cita o percentual da receita gasto em manutenção', () => {
    expect(marcado).toContain('A manutenção consumiu 7,8% da receita.');
  });

  it('a composição da receita aparece com as duas barras e a legenda', () => {
    expect(marcado).toContain('Composição da receita');
    expect(marcado).toContain('aria-label="Locações: 69,5%');
    expect(marcado).toContain('Seminovos: 30,5%');
  });

  it('não tem os quatro cartões nem as margens negativas que o desenho antigo usava', () => {
    expect(marcado).not.toMatch(/-mx-|-mb-/);
    expect(marcado).not.toContain('rounded-cartao');
  });
});

describe('CartoesCustoResultado (sem valores e nulos)', () => {
  it('gestor de frota: sem faturamento, total, composição nem percentual da receita, mas com o custo', () => {
    const marcado = renderizar({ dados: RESULTADO_GESTOR });
    expect(marcado).not.toContain('Faturamento');
    expect(marcado).not.toContain('Faturamento menos manutenção');
    expect(marcado).not.toContain('da receita');
    expect(marcado).not.toContain('Composição da receita');
    expect(marcado).not.toContain('Locações');
    expect(marcado).toContain('Custo de manutenção da frota');
    expect(marcado).toContain('R$ 142.800,00');
    expect(marcado).toContain('R$ 81.300,00');
    expect(marcado).toContain('R$ 61.500,00');
  });

  it('vazamento: com valoresVisiveis falso, nenhum valor de receita aparece, mesmo preenchido', () => {
    const marcado = renderizar({ dados: { ...RESULTADO_ADMIN, valoresVisiveis: false } });
    expect(marcado).not.toContain('R$ 1.842.650');
    expect(marcado).not.toContain('R$ 1.146,16');
    expect(marcado).not.toContain('Faturamento');
    expect(marcado).not.toContain('Ticket Médio');
    expect(marcado).not.toContain('Locações:');
    expect(marcado).not.toContain('acima do período');
  });

  it('nulos com valoresVisiveis verdadeiro: traço nos valores, sem frase de variação e sem quebrar', () => {
    const marcado = renderizar({
      dados: {
        ...RESULTADO_ADMIN,
        faturamentoStr: '',
        variacaoFaturamentoPercentual: null,
        faturamentoAnteriorStr: '',
        percentualCustoSobreFaturamento: null,
      },
    });
    expect(marcado).toContain('>—<');
    expect(marcado).not.toContain('acima do período');
    expect(marcado).not.toContain('A manutenção consumiu');
    expect(marcado).not.toContain('undefined');
  });

  it('sem variação e com o período anterior completo: a frase "Período anterior" cita as datas e o valor', () => {
    const marcado = renderizar({
      dados: { ...RESULTADO_ADMIN, variacaoFaturamentoPercentual: null, deAnteriorStr: '02/10/2026', ateAnteriorStr: '31/10/2026', faturamentoAnteriorStr: 'R$ 0,00' },
    });
    expect(marcado).toContain('Período anterior: 02/10/2026 a 31/10/2026 (R$ 0,00).');
  });

  it('sem variação e sem alguma parte do período anterior: nenhuma frase "Período anterior", sem traços soltos', () => {
    const semDatas = renderizar({
      dados: { ...RESULTADO_ADMIN, variacaoFaturamentoPercentual: null, deAnteriorStr: '', ateAnteriorStr: '', faturamentoAnteriorStr: 'R$ 0,00' },
    });
    const semValor = renderizar({
      dados: { ...RESULTADO_ADMIN, variacaoFaturamentoPercentual: null, deAnteriorStr: '02/10/2026', ateAnteriorStr: '31/10/2026', faturamentoAnteriorStr: '' },
    });
    for (const marcado of [semDatas, semValor]) {
      expect(marcado).not.toContain('Período anterior');
      expect(marcado).not.toContain('— a —');
    }
  });

  it('período sem ordem encerrada e sem receita: o aviso de período vazio com os dois motivos', () => {
    const marcado = renderizar({ dados: { ...RESULTADO_VAZIO_ADMIN, quantidadeOrdensEncerradas: 0 } });
    expect(marcado).toContain('Nenhuma ordem encerrada e nenhuma receita no período.');
  });

  it('com ordem encerrada, não há aviso de período vazio', () => {
    expect(renderizar({ dados: RESULTADO_ADMIN })).not.toContain('Nenhuma ordem encerrada');
  });
});
