import type { Ref } from 'react';
import { Icone } from '@/components/ui';

export interface AlertaRecuperacaoProps {
  /** Mensagem do alerta geral, ou null quando não há erro geral. */
  mensagem: string | null;
  /** Ref do alerta para o foco depois do erro (o alerta só existe quando há mensagem). */
  alertaRef?: Ref<HTMLDivElement>;
}

/**
 * Alerta geral da tela (erros que não são de um campo). Ícone e texto, sem depender só da cor. Sobre a barra escura da
 * garagem, o fundo é o vermelho de erro com texto branco (contraste AA). Redesenhado em 11/12/2026.
 */
export function AlertaRecuperacao({ mensagem, alertaRef }: AlertaRecuperacaoProps) {
  if (mensagem === null) return null;
  return (
    <div
      ref={alertaRef}
      role="alert"
      tabIndex={-1}
      className="flex items-start gap-2 rounded-bloco bg-erro p-3 text-corpo-denso font-medium text-branco focus:outline-none focus-visible:ring-2 focus-visible:ring-acento-foco-sobre-preto"
    >
      <Icone nome="error" tamanho={20} className="mt-0.5" />
      <p>{mensagem}</p>
    </div>
  );
}
