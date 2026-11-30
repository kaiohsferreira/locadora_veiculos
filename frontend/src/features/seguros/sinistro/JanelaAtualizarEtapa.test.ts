import { describe, expect, it } from 'vitest';
import { criarEsquemaAlteracaoSinistro, ehStatusPermitido, TAMANHO_MAXIMO_OBSERVACAO } from '@/features/seguros/regras/esquemaAlteracaoSinistro';

describe('esquema da janela "Atualizar etapa do sinistro" (F4, Zod)', () => {
  const esquema = criarEsquemaAlteracaoSinistro(['EM_ANALISE']);

  it('aceita uma etapa permitida, com ou sem observação', () => {
    expect(esquema.safeParse({ status: 'EM_ANALISE', observacao: '' }).success).toBe(true);
    expect(esquema.safeParse({ status: 'EM_ANALISE', observacao: 'Vistoria marcada.' }).success).toBe(true);
  });

  it('recusa uma etapa fora dos caminhos permitidos, com a mensagem do projeto', () => {
    const resultado = esquema.safeParse({ status: 'ENCERRADO', observacao: '' });

    expect(resultado.success).toBe(false);
    if (!resultado.success) expect(resultado.error.issues[0].message).toBe('Escolha uma etapa permitida.');
  });

  it('o limite de 500 caracteres vale, sem contar os espaços das pontas', () => {
    expect(TAMANHO_MAXIMO_OBSERVACAO).toBe(500);
    expect(esquema.safeParse({ status: 'EM_ANALISE', observacao: 'a'.repeat(500) }).success).toBe(true);
    expect(esquema.safeParse({ status: 'EM_ANALISE', observacao: `  ${'a'.repeat(500)}  ` }).success).toBe(true);

    const acima = esquema.safeParse({ status: 'EM_ANALISE', observacao: 'a'.repeat(501) });
    expect(acima.success).toBe(false);
    if (!acima.success) expect(acima.error.issues[0].message).toBe('A observação deve ter no máximo 500 caracteres.');
  });

  it('ehStatusPermitido confere a lista de próximos status', () => {
    expect(ehStatusPermitido('APROVADO', ['APROVADO', 'NEGADO'])).toBe(true);
    expect(ehStatusPermitido('ABERTO', ['APROVADO', 'NEGADO'])).toBe(false);
  });
});
