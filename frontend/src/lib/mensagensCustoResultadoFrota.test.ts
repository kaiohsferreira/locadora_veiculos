import { describe, expect, it } from 'vitest';
import {
  mensagemCustoBarraComposicao,
  mensagemCustoDaReceita,
  mensagemCustoDiariasTexto,
  mensagemCustoDiasTexto,
  mensagemCustoErroLimite,
  mensagemCustoOrdensNoTotal,
  mensagemCustoPeriodo,
  mensagemCustoUnidades,
  mensagemCustoVeiculosDaFrota,
  mensagemCustoVsAnterior,
  mensagemCustoNumeroOrdem,
  mensagemCustoFiltroComTotal,
} from '@/lib/mensagensCustoResultadoFrota';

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

describe('número da ordem no botão Encerrar OS', () => {
  it('usa o mesmo formato da tela 14: "#8841"', () => {
    expect(mensagemCustoNumeroOrdem(8841)).toBe('#8841');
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

  it('período e comparação usam as datas prontas do servidor, sem transformar', () => {
    expect(mensagemCustoPeriodo('01/11/2026', '30/11/2026')).toBe('Período: 01/11/2026 a 30/11/2026');
    expect(mensagemCustoVsAnterior('02/10/2026', '31/10/2026', 'R$ 0,00')).toBe('vs. 02/10/2026 a 31/10/2026 (R$ 0,00)');
  });

  it('o aria-label da barra da composição sai de uma função de mensagem', () => {
    expect(mensagemCustoBarraComposicao('Locações', '69,5%')).toBe('Locações: 69,5%');
  });

  it('unidades das ordens abertas e textos com valor já formatado', () => {
    expect(mensagemCustoUnidades('22')).toBe('22 unid.');
    expect(mensagemCustoDaReceita('7,8%')).toBe('7,8% da receita');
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
