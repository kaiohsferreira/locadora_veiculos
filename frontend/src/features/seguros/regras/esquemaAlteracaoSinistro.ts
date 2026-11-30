/** Esquema da janela "Atualizar etapa do sinistro" (F4: validação com Zod antes de chamar a API). */
import { z } from 'zod';
import { SINISTRO_ERRO_ETAPA, SINISTRO_ERRO_OBSERVACAO } from '@/lib/mensagensSinistro';
import type { StatusSinistro } from '@/types/enums';

/** Tamanho máximo da observação (coluna sinistro_historico.observacao). */
export const TAMANHO_MAXIMO_OBSERVACAO = 500;

/** Valores do formulário como o usuário escolhe: a etapa (texto) e a observação. */
export interface ValoresAlteracaoSinistro {
  status: string;
  observacao: string;
}

/** Confere se o texto é um dos próximos status permitidos para o sinistro. */
export function ehStatusPermitido(valor: string, opcoes: readonly StatusSinistro[]): boolean {
  return (opcoes as readonly string[]).includes(valor);
}

/** Esquema da janela: a etapa precisa ser um dos caminhos permitidos; a observação é opcional e tem até 500 caracteres. */
export function criarEsquemaAlteracaoSinistro(opcoes: readonly StatusSinistro[]) {
  return z.object({
    status: z.string().refine((valor) => ehStatusPermitido(valor, opcoes), { error: SINISTRO_ERRO_ETAPA }),
    observacao: z.string().trim().max(TAMANHO_MAXIMO_OBSERVACAO, { error: SINISTRO_ERRO_OBSERVACAO }),
  });
}
