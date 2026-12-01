import { describe, expect, it } from 'vitest';
import {
  mensagemCustoBarraComposicao,
  mensagemCustoDaReceita,
  mensagemCustoDiasTexto,
  mensagemCustoErroLimite,
  mensagemCustoLocacoesFaturadas,
  mensagemCustoOrdensNoTotal,
  mensagemCustoPeriodo,
  mensagemCustoUnidades,
  mensagemCustoVeiculosDaFrota,
  mensagemCustoVsAnterior,
} from '@/lib/mensagensCustoResultadoFrota';

describe('mensagens com número (singular e plural)', () => {
  it('locações faturadas: singular para um, plural para zero e para mais', () => {
    expect(mensagemCustoLocacoesFaturadas(1, '1')).toBe('1 locação faturada');
    expect(mensagemCustoLocacoesFaturadas(3, '3')).toBe('3 locações faturadas');
    expect(mensagemCustoLocacoesFaturadas(0, '0')).toBe('0 locações faturadas');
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
