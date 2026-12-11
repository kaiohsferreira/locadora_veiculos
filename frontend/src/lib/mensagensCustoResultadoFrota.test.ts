import { describe, expect, it } from 'vitest';
import {
  mensagemCustoBarraComposicao,
  mensagemCustoDiariasTexto,
  mensagemCustoDiasTexto,
  mensagemCustoErroLimite,
  mensagemCustoOrdensNoTotal,
  mensagemCustoPeriodoAnterior,
  mensagemCustoVeiculosDaFrota,
  mensagemCustoVariacaoFaturamento,
  mensagemCustoConsumoReceita,
  mensagemCustoResultadoDeAte,
  mensagemCustoParadosPorTipo,
  mensagemCustoRotuloAbertasDoTipo,
  mensagemCustoFiltroComTotal,
} from '@/lib/mensagensCustoResultadoFrota';

describe('título do resultado e frases do protótipo', () => {
  it('título com as datas prontas do servidor', () => {
    expect(mensagemCustoResultadoDeAte('01/11/2026', '30/11/2026')).toBe('Resultado de 01/11/2026 a 30/11/2026');
  });

  it('variação do faturamento: acima, abaixo e igual ao período anterior', () => {
    expect(mensagemCustoVariacaoFaturamento(14.2, '14,2%', '02/10/2026', '31/10/2026', 'R$ 1.613.500,00')).toBe(
      'Faturamento 14,2% acima do período de 02/10/2026 a 31/10/2026 (R$ 1.613.500,00).',
    );
    expect(mensagemCustoVariacaoFaturamento(-3.5, '3,5%', '02/10/2026', '31/10/2026', 'R$ 100,00')).toBe(
      'Faturamento 3,5% abaixo do período de 02/10/2026 a 31/10/2026 (R$ 100,00).',
    );
    expect(mensagemCustoVariacaoFaturamento(0, '0%', '02/10/2026', '31/10/2026', 'R$ 0,00')).toBe(
      'Faturamento igual ao período de 02/10/2026 a 31/10/2026 (R$ 0,00).',
    );
  });

  it('consumo da receita pela manutenção', () => {
    expect(mensagemCustoConsumoReceita('7,8%')).toBe('A manutenção consumiu 7,8% da receita.');
  });

  it('nome acessível dos veículos parados e singular para uma ordem', () => {
    expect(mensagemCustoParadosPorTipo('7', '5')).toBe('7 em manutenção preventiva e 5 em corretiva.');
    expect(mensagemCustoRotuloAbertasDoTipo(1, 'preventiva', 'preventivas')).toBe('preventiva');
    expect(mensagemCustoRotuloAbertasDoTipo(0, 'corretiva', 'corretivas')).toBe('corretivas');
  });
});

describe('rótulo do filtro com o número', () => {
  it('com número, o número entre parênteses depois do rótulo', () => {
    expect(mensagemCustoFiltroComTotal('Preventivas', '2')).toBe('Preventivas (2)');
    expect(mensagemCustoFiltroComTotal('Todas', '1.234')).toBe('Todas (1.234)');
  });

  it('sem número (null ou vazio), só o rótulo', () => {
    expect(mensagemCustoFiltroComTotal('Corretivas', null)).toBe('Corretivas');
    expect(mensagemCustoFiltroComTotal('Corretivas', '')).toBe('Corretivas');
    expect(mensagemCustoFiltroComTotal('Corretivas', '   ')).toBe('Corretivas');
  });
});

describe('frase do período anterior (item 6 da revisão)', () => {
  it('sem variação, o período anterior aparece com as datas e o valor do servidor', () => {
    expect(mensagemCustoPeriodoAnterior('02/10/2026', '31/10/2026', 'R$ 0,00')).toBe(
      'Período anterior: 02/10/2026 a 31/10/2026 (R$ 0,00).',
    );
  });
});

describe('mensagens com número (singular e plural)', () => {
  it('duração média: singular só para exatamente um; o número vem pronto do servidor', () => {
    expect(mensagemCustoDiariasTexto('1,0', true)).toBe('1,0 diária');
    expect(mensagemCustoDiariasTexto('4,2', false)).toBe('4,2 diárias');
    expect(mensagemCustoDiariasTexto('0,0', false)).toBe('0,0 diárias');
  });

  it('veículos parados: singular para 1, plural para 0 e 2 (o número vai em negrito ao lado)', () => {
    expect(mensagemCustoVeiculosDaFrota(0, '0%')).toBe('veículos (0% da frota total)');
    expect(mensagemCustoVeiculosDaFrota(1, '16,7%')).toBe('veículo (16,7% da frota total)');
    expect(mensagemCustoVeiculosDaFrota(2, '2,8%')).toBe('veículos (2,8% da frota total)');
  });

  it('comparação usa as datas prontas do servidor, sem transformar', () => {
    expect(mensagemCustoVariacaoFaturamento(0, '0%', '02/10/2026', '31/10/2026', 'R$ 0,00')).toContain('02/10/2026 a 31/10/2026');
  });

  it('o aria-label da barra da composição sai de uma função de mensagem', () => {
    expect(mensagemCustoBarraComposicao('Locações', '69,5%')).toBe('Locações: 69,5%');
  });

  it('dias do tempo médio: singular só para um dia', () => {
    expect(mensagemCustoDiasTexto('1,0', true)).toBe('1,0 dia');
    expect(mensagemCustoDiasTexto('3,4', false)).toBe('3,4 dias');
  });

  it('total de ordens: singular para uma, plural para as outras', () => {
    expect(mensagemCustoOrdensNoTotal(1, '1')).toBe('1 ordem');
    expect(mensagemCustoOrdensNoTotal(38, '38')).toBe('38 ordens');
    expect(mensagemCustoOrdensNoTotal(0, '0')).toBe('0 ordens');
  });

  it('o limite de período leva o número de dias', () => {
    expect(mensagemCustoErroLimite(366)).toBe('O período informado passa do limite de 366 dias.');
  });
});
