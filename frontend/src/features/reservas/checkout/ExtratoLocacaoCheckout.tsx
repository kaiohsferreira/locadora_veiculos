import type { ReactNode } from 'react';
import { ListaChaveValor, type ItemChaveValor } from '@/components/ui';
import { MENSAGENS_CHECKOUT_RESERVA as texto } from '@/lib/mensagensCheckoutReserva';

export interface ExtratoLocacaoCheckoutProps {
  /** Linhas do extrato: datas, diárias e total (o total usa `total: true`). */
  itens: readonly ItemChaveValor[];
  /** Situação, avisos e o botão de confirmação, abaixo das linhas. */
  children: ReactNode;
}

/**
 * Extrato da locação (caixa de resumo do checkout): datas, diárias, total e a ação de confirmar. É a caixa de resumo
 * fixa da locação, com a sombra do protótipo (`shadow-resumo-fixo`): uma das três exceções de sombra do DESIGN.md.
 */
export function ExtratoLocacaoCheckout({ itens, children }: ExtratoLocacaoCheckoutProps) {
  return (
    <section
      aria-labelledby="titulo-extrato-checkout"
      className="flex min-w-0 flex-col gap-5 rounded-painel border border-linha bg-branco p-5 shadow-resumo-fixo sm:p-6"
    >
      <h2 id="titulo-extrato-checkout" className="text-titulo-secao text-preto">{texto.extrato}</h2>
      <ListaChaveValor itens={itens} />
      {children}
    </section>
  );
}
