import { describe, expect, it } from 'vitest';
import {
  DIAS_MAXIMOS_PERIODO_CUSTO,
  criarEsquemaPeriodo,
  diasEntre,
} from '@/features/manutencao/custo-resultado/esquemaPeriodo';
import {
  MENSAGEM_CUSTO_ERRO_DATA_FINAL,
  MENSAGEM_CUSTO_ERRO_DATA_INICIAL,
  MENSAGEM_CUSTO_ERRO_DATA_INVALIDA,
  MENSAGEM_CUSTO_ERRO_INTERVALO,
  mensagemCustoErroLimite,
} from '@/lib/mensagensCustoResultadoFrota';

/** Soma dias a uma data AAAA-MM-DD pelo calendário UTC (sem fuso). */
function somarDias(iso: string, dias: number): string {
  const [ano, mes, dia] = iso.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return data.toISOString().slice(0, 10);
}

function validar(valores: { de: string; ate: string }) {
  return criarEsquemaPeriodo().safeParse(valores);
}

function mensagensDoCampo(valores: { de: string; ate: string }, campo: 'de' | 'ate'): string[] {
  const resultado = validar(valores);
  if (resultado.success) return [];
  return resultado.error.issues.filter((issue) => issue.path[0] === campo).map((issue) => issue.message);
}

describe('diasEntre', () => {
  it('conta a diferença em dias, sem contar o dia da data inicial duas vezes', () => {
    expect(diasEntre('2026-11-01', '2026-11-01')).toBe(0);
    expect(diasEntre('2026-11-01', '2026-11-30')).toBe(29);
  });

  it('atravessa fevereiro bissexto sem erro', () => {
    expect(diasEntre('2028-02-28', '2028-03-01')).toBe(2);
  });

  it('data invertida dá negativo', () => {
    expect(diasEntre('2026-11-02', '2026-11-01')).toBe(-1);
  });
});

describe('criarEsquemaPeriodo', () => {
  it('limite de 366 dias', () => {
    expect(DIAS_MAXIMOS_PERIODO_CUSTO).toBe(366);
  });

  it('os dois campos são obrigatórios, com o texto de cada um', () => {
    expect(mensagensDoCampo({ de: '', ate: '2026-11-30' }, 'de')).toEqual([MENSAGEM_CUSTO_ERRO_DATA_INICIAL]);
    expect(mensagensDoCampo({ de: '2026-11-01', ate: '' }, 'ate')).toEqual([MENSAGEM_CUSTO_ERRO_DATA_FINAL]);
  });

  it('data que não é AAAA-MM-DD real é recusada', () => {
    expect(mensagensDoCampo({ de: '2026-13-40', ate: '2026-11-30' }, 'de')).toEqual([MENSAGEM_CUSTO_ERRO_DATA_INVALIDA]);
    expect(mensagensDoCampo({ de: '2026-02-30', ate: '2026-11-30' }, 'de')).toEqual([MENSAGEM_CUSTO_ERRO_DATA_INVALIDA]);
  });

  it('data inicial depois da final barra no campo inicial, com o texto do servidor', () => {
    expect(mensagensDoCampo({ de: '2026-11-02', ate: '2026-11-01' }, 'de')).toEqual([MENSAGEM_CUSTO_ERRO_INTERVALO]);
  });

  it('mesmo dia é um período válido', () => {
    expect(validar({ de: '2026-11-01', ate: '2026-11-01' }).success).toBe(true);
  });

  it('exatamente 366 dias de diferença passa', () => {
    const de = '2026-01-01';
    expect(validar({ de, ate: somarDias(de, 366) }).success).toBe(true);
  });

  it('367 dias de diferença barra no campo final, com o limite de 366 dias', () => {
    const de = '2026-01-01';
    const ate = somarDias(de, 367);
    expect(mensagensDoCampo({ de, ate }, 'ate')).toEqual([mensagemCustoErroLimite(366)]);
    expect(mensagemCustoErroLimite(366)).toBe('O período informado passa do limite de 366 dias.');
  });
});
