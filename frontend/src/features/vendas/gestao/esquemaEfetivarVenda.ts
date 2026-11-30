/** Esquema da janela "Efetivar venda" (F4: validação com Zod antes de chamar a API). */
import { z } from 'zod';
import { GESTAO_VENDAS_ERRO_FORMA, GESTAO_VENDAS_ERRO_NOTA } from '@/lib/mensagensGestaoVendas';
import type { FormaPagamentoVenda } from '@/types/gestaoVendas';
import { FORMAS_PAGAMENTO_VENDA, TAMANHO_MAXIMO_NOTA_FISCAL } from './regrasGestaoVendas';

/** Valores do formulário como o usuário digita: a forma (texto do select) e a nota fiscal (texto livre). */
export interface ValoresEfetivacao {
  formaPagamento: string;
  numeroNotaFiscal: string;
}

/** Confere se o texto é uma das formas de pagamento da venda. */
export function ehFormaPagamento(valor: string): valor is FormaPagamentoVenda {
  return (FORMAS_PAGAMENTO_VENDA as readonly string[]).includes(valor);
}

/** Esquema da janela: forma obrigatória (uma das três); nota fiscal opcional, aparada, com até 20 caracteres. */
export function criarEsquemaEfetivacao() {
  return z.object({
    formaPagamento: z.string().refine(ehFormaPagamento, { error: GESTAO_VENDAS_ERRO_FORMA }),
    numeroNotaFiscal: z.string().trim().max(TAMANHO_MAXIMO_NOTA_FISCAL, { error: GESTAO_VENDAS_ERRO_NOTA }),
  });
}
