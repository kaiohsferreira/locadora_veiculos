import { describe, expect, it } from 'vitest';
import {
  avisoPeriodoVazio,
  larguraDasBarras,
  percentualDaBarra,
  textoDuracaoMedia,
  textoPercentual,
  textoTempoMedioOficina,
  valorLiquidoFaturamento,
  valorOuAusente,
} from '@/features/manutencao/custo-resultado/regrasCustoResultado';
import {
  MENSAGEM_CUSTO_VAZIO_COM_VALORES,
  MENSAGEM_CUSTO_VAZIO_SEM_VALORES,
} from '@/lib/mensagensCustoResultadoFrota';
import { VALOR_AUSENTE } from '@/lib/formatters';
import { RESULTADO_ADMIN, RESULTADO_GESTOR, RESULTADO_VAZIO_ADMIN } from './fixturasCustoResultado';

describe('valorLiquidoFaturamento (faturamento menos manutenção)', () => {
  it('é a diferença entre o faturamento e o custo total, em reais com duas casas', () => {
    expect(valorLiquidoFaturamento(1842650, 142800)).toBe(1699850);
    expect(valorLiquidoFaturamento(100.1, 0.2)).toBe(99.9);
  });

  it('pode ser negativo quando a manutenção supera o faturamento', () => {
    expect(valorLiquidoFaturamento(1000, 1500)).toBe(-500);
  });
});

describe('textoDuracaoMedia', () => {
  it('nulo (sem locação faturada) vira o traço, sem a palavra diárias', () => {
    expect(textoDuracaoMedia(null, '')).toBe(VALOR_AUSENTE);
  });

  it('exatamente 1 vira o singular; 4,2 e 0,0 ficam no plural, com o texto do servidor', () => {
    expect(textoDuracaoMedia(1, '1,0')).toBe('1,0 diária');
    expect(textoDuracaoMedia(4.2, '4,2')).toBe('4,2 diárias');
    expect(textoDuracaoMedia(0, '0,0')).toBe('0,0 diárias');
  });

  it('o singular depende só do número: 1,2 fica no plural', () => {
    expect(textoDuracaoMedia(1.2, '1,2')).toBe('1,2 diárias');
  });

  it('número ausente (API antiga, sem o campo) vira o traço, mesmo com o texto presente', () => {
    expect(textoDuracaoMedia(undefined, '4,2')).toBe(VALOR_AUSENTE);
  });

  it('texto ausente, nulo ou vazio vira o traço, mesmo com o número presente', () => {
    expect(textoDuracaoMedia(4.2, undefined)).toBe(VALOR_AUSENTE);
    expect(textoDuracaoMedia(4.2, null)).toBe(VALOR_AUSENTE);
    expect(textoDuracaoMedia(4.2, '')).toBe(VALOR_AUSENTE);
    expect(textoDuracaoMedia(4.2, '   ')).toBe(VALOR_AUSENTE);
  });

  it('nada disso deixa a palavra "undefined" aparecer', () => {
    expect(textoDuracaoMedia(undefined, undefined)).toBe(VALOR_AUSENTE);
    expect(textoDuracaoMedia(undefined, undefined)).not.toContain('undefined');
  });
});

describe('percentuais e barras', () => {
  it('percentual com uma casa, e traço quando não há base', () => {
    expect(textoPercentual(7.8)).toBe('7,8%');
    expect(textoPercentual(null)).toBe(VALOR_AUSENTE);
    expect(textoPercentual(2.8)).toBe('2,8%');
    expect(textoPercentual(0)).toBe('0,0%');
  });

  it('a barra fica entre 0 e 100 e nulo vira zero', () => {
    expect(percentualDaBarra(69.5)).toBe(69.5);
    expect(percentualDaBarra(null)).toBe(0);
    expect(percentualDaBarra(150)).toBe(100);
    expect(percentualDaBarra(-3)).toBe(0);
  });

  it('a composição usa os percentuais do servidor, e zero quando não há faturamento', () => {
    expect(larguraDasBarras(RESULTADO_ADMIN)).toEqual({ locacoes: 69.5, seminovos: 30.5 });
    expect(larguraDasBarras(RESULTADO_GESTOR)).toEqual({ locacoes: 0, seminovos: 0 });
  });
});

describe('textoTempoMedioOficina', () => {
  it('plural para zero e para mais de um; singular só para exatamente um dia', () => {
    expect(textoTempoMedioOficina(3.4, '3,4')).toBe('3,4 dias');
    expect(textoTempoMedioOficina(0, '0,0')).toBe('0,0 dias');
    expect(textoTempoMedioOficina(1, '1,0')).toBe('1,0 dia');
  });

  it('sem ordem encerrada (nulo) vira o traço, sem a palavra dias', () => {
    expect(textoTempoMedioOficina(null, '')).toBe(VALOR_AUSENTE);
  });
});

describe('valorOuAusente', () => {
  it('texto vazio do servidor vira o traço; texto formatado passa igual', () => {
    expect(valorOuAusente('')).toBe(VALOR_AUSENTE);
    expect(valorOuAusente('R$ 1.146,16')).toBe('R$ 1.146,16');
  });

  it('não quebra se um campo de texto vier nulo ou ausente', () => {
    expect(valorOuAusente(null)).toBe(VALOR_AUSENTE);
    expect(valorOuAusente(undefined)).toBe(VALOR_AUSENTE);
    expect(valorOuAusente('   ')).toBe(VALOR_AUSENTE);
  });
});

describe('avisoPeriodoVazio', () => {
  it('sem ordem encerrada e sem receita, para quem vê valores, avisa os dois', () => {
    expect(avisoPeriodoVazio(RESULTADO_VAZIO_ADMIN)).toBe(MENSAGEM_CUSTO_VAZIO_COM_VALORES);
  });

  it('sem ordem encerrada, para quem não vê valores, avisa só a ordem', () => {
    expect(avisoPeriodoVazio({ ...RESULTADO_GESTOR, quantidadeOrdensEncerradas: 0 })).toBe(MENSAGEM_CUSTO_VAZIO_SEM_VALORES);
  });

  it('com ordem encerrada, não há aviso', () => {
    expect(avisoPeriodoVazio(RESULTADO_ADMIN)).toBeNull();
    expect(avisoPeriodoVazio(RESULTADO_GESTOR)).toBeNull();
  });
});
