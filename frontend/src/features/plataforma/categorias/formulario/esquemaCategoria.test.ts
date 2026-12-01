import { describe, expect, it } from 'vitest';
import {
  mensagemCategoriaDescricaoTamanho,
  mensagemCategoriaNomeTamanho,
  TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO,
  TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA,
  TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA_PRECISAO,
} from '@/lib/mensagensPlataforma';
import { digitosInteirosDiaria, ESQUEMA_CATEGORIA, LIMITES_CATEGORIA } from './esquemaCategoria';

/** Valores válidos de base; cada teste troca só o campo que quer provar. */
const VALIDO = { nome: 'SUV', descricao: 'Utilitários de porte médio', valorDiariaBase: '180,00' };

/** Primeira mensagem de erro do esquema para os valores dados (ou null quando passa). */
function primeiraMensagem(valores: Partial<typeof VALIDO>): string | null {
  const resultado = ESQUEMA_CATEGORIA.safeParse({ ...VALIDO, ...valores });
  if (resultado.success) return null;
  return resultado.error.issues[0]?.message ?? null;
}

describe('ESQUEMA_CATEGORIA: nome', () => {
  it('aceita os valores válidos', () => {
    expect(primeiraMensagem({})).toBeNull();
  });

  it('nome vazio ou só com espaços pede o nome', () => {
    expect(primeiraMensagem({ nome: '' })).toBe(TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO);
    expect(primeiraMensagem({ nome: '   ' })).toBe(TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO);
  });

  it('até 50 caracteres (aparados) passa; 51 não', () => {
    expect(primeiraMensagem({ nome: 'a'.repeat(LIMITES_CATEGORIA.nome) })).toBeNull();
    expect(primeiraMensagem({ nome: `  ${'a'.repeat(LIMITES_CATEGORIA.nome)}  ` })).toBeNull();
    expect(primeiraMensagem({ nome: 'a'.repeat(LIMITES_CATEGORIA.nome + 1) })).toBe(
      mensagemCategoriaNomeTamanho(LIMITES_CATEGORIA.nome),
    );
  });
});

describe('ESQUEMA_CATEGORIA: descrição', () => {
  it('é opcional: vazia passa', () => {
    expect(primeiraMensagem({ descricao: '' })).toBeNull();
  });

  it('até 200 caracteres passa; 201 não', () => {
    expect(primeiraMensagem({ descricao: 'd'.repeat(LIMITES_CATEGORIA.descricao) })).toBeNull();
    expect(primeiraMensagem({ descricao: 'd'.repeat(LIMITES_CATEGORIA.descricao + 1) })).toBe(
      mensagemCategoriaDescricaoTamanho(LIMITES_CATEGORIA.descricao),
    );
  });
});

describe('ESQUEMA_CATEGORIA: diária base', () => {
  it('tem de ser maior que zero', () => {
    expect(primeiraMensagem({ valorDiariaBase: '' })).toBe(TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA);
    expect(primeiraMensagem({ valorDiariaBase: '0,00' })).toBe(TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA);
  });

  it('aceita o valor com centavos na máscara pt-BR', () => {
    expect(primeiraMensagem({ valorDiariaBase: '1.500,75' })).toBeNull();
  });

  it('até 8 dígitos inteiros; 9 dígitos é erro de precisão', () => {
    expect(primeiraMensagem({ valorDiariaBase: '99.999.999,99' })).toBeNull();
    expect(primeiraMensagem({ valorDiariaBase: '999.999.999,00' })).toBe(TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA_PRECISAO);
  });
});

describe('digitosInteirosDiaria', () => {
  it('conta só a parte inteira, sem os pontos de milhar', () => {
    expect(digitosInteirosDiaria('1.500,75')).toBe(4);
    expect(digitosInteirosDiaria('0,50')).toBe(1);
    expect(digitosInteirosDiaria('')).toBe(0);
  });
});
