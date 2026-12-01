/**
 * Validação do formulário de categoria com Zod (nova e editar). Espelha as regras do servidor (CategoriaVO e
 * CategoriaVOValidator, contrato categoria v4); o servidor valida de novo e é a palavra final.
 */
import { z } from 'zod';
import { converterMoedaPtBrParaNumero } from '@/lib/formatters';
import {
  mensagemCategoriaDescricaoTamanho,
  mensagemCategoriaNomeTamanho,
  TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO,
  TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA,
  TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA_PRECISAO,
} from '@/lib/mensagensPlataforma';

/** Limites do contrato: nome até 50, descrição até 200, diária com até 8 dígitos inteiros (coluna NUMERIC(10,2)). */
export const LIMITES_CATEGORIA = {
  nome: 50,
  descricao: 200,
  digitosInteirosDiaria: 8,
} as const;

/** Valores do formulário. A diária é o texto digitado com a máscara (ex.: "150,00"). */
export interface FormularioCategoria {
  nome: string;
  descricao: string;
  valorDiariaBase: string;
}

/** Texto com algo além de espaços. */
function temTexto(valor: string): boolean {
  return valor.trim().length > 0;
}

/** Quantidade de dígitos da parte inteira de um valor em reais digitado (ex.: "1.500,00" → 4). */
export function digitosInteirosDiaria(texto: string): number {
  const parteInteira = texto.trim().split(',')[0] ?? '';
  return parteInteira.replace(/\./g, '').length;
}

/** Diária válida: número maior que zero, digitado em formato pt-BR. */
function diariaMaiorQueZero(texto: string): boolean {
  const valor = converterMoedaPtBrParaNumero(texto);
  return valor !== null && valor > 0;
}

/** Esquema do formulário de categoria. Cada campo para na primeira regra que falha. */
export const ESQUEMA_CATEGORIA = z.object({
  nome: z
    .string()
    .refine(temTexto, { error: TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO })
    .refine((valor) => valor.trim().length <= LIMITES_CATEGORIA.nome, {
      error: mensagemCategoriaNomeTamanho(LIMITES_CATEGORIA.nome),
    }),

  descricao: z.string().refine((valor) => valor.trim().length <= LIMITES_CATEGORIA.descricao, {
    error: mensagemCategoriaDescricaoTamanho(LIMITES_CATEGORIA.descricao),
  }),

  valorDiariaBase: z
    .string()
    .refine(diariaMaiorQueZero, { error: TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA })
    .refine((valor) => digitosInteirosDiaria(valor) <= LIMITES_CATEGORIA.digitosInteirosDiaria, {
      error: TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA_PRECISAO,
    }),
});
