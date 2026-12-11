import { describe, expect, it } from 'vitest';
import { mensagemFaturasComVencimento, mensagemVencimentoFatura } from '@/lib/mensagens';

describe('mensagemVencimentoFatura: fronteiras da frase de vencimento', () => {
  it('0 dias: "Vence hoje, <data>."', () => {
    expect(mensagemVencimentoFatura(0, '12/12/2026')).toBe('Vence hoje, 12/12/2026.');
  });

  it('1 dia: "Vence amanhã, <data>."', () => {
    expect(mensagemVencimentoFatura(1, '12/12/2026')).toBe('Vence amanhã, 12/12/2026.');
  });

  it('2 dias: "Vence em 2 dias, <data>."', () => {
    expect(mensagemVencimentoFatura(2, '13/12/2026')).toBe('Vence em 2 dias, 13/12/2026.');
  });

  it('-1 dia: "Venceu ontem, <data>."', () => {
    expect(mensagemVencimentoFatura(-1, '10/12/2026')).toBe('Venceu ontem, 10/12/2026.');
  });

  it('-2 dias: "Venceu há 2 dias, <data>." (N positivo no texto)', () => {
    expect(mensagemVencimentoFatura(-2, '09/12/2026')).toBe('Venceu há 2 dias, 09/12/2026.');
  });

  it('sem dias (nulo ou ausente): nenhuma frase', () => {
    expect(mensagemVencimentoFatura(null, '12/12/2026')).toBeNull();
    expect(mensagemVencimentoFatura(undefined, '12/12/2026')).toBeNull();
  });

  it('sem data (nula, ausente ou vazia): nenhuma frase', () => {
    expect(mensagemVencimentoFatura(1, null)).toBeNull();
    expect(mensagemVencimentoFatura(1, undefined)).toBeNull();
    expect(mensagemVencimentoFatura(1, '')).toBeNull();
  });

  it('dias que não são inteiro: nenhuma frase', () => {
    expect(mensagemVencimentoFatura(1.5, '12/12/2026')).toBeNull();
  });
});

describe('mensagemFaturasComVencimento: a linha inteira do bloco preto', () => {
  it('com vencimento de fronteira (2 dias): as duas frases na mesma linha', () => {
    expect(mensagemFaturasComVencimento(1, 2, '13/12/2026')).toBe(
      '1 fatura aguardando regularização. Vence em 2 dias, 13/12/2026.',
    );
  });

  it('com vencimento de fronteira (-2 dias): as duas frases na mesma linha', () => {
    expect(mensagemFaturasComVencimento(2, -2, '09/12/2026')).toBe(
      '2 faturas aguardando regularização. Venceu há 2 dias, 09/12/2026.',
    );
  });

  it('sem vencimento: só a primeira frase', () => {
    expect(mensagemFaturasComVencimento(1, null, null)).toBe('1 fatura aguardando regularização.');
  });
});
