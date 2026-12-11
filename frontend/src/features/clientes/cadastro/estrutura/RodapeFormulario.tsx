import type { ReactNode } from 'react';

export interface RodapeFormularioProps {
  children: ReactNode;
  className?: string;
}

/**
 * Rodapé do formulário (`.ft` do protótipo): linha de separação em cima, com voltar à esquerda e avançar à direita
 * (em telas estreitas, quebra para a linha de baixo). Para que serve: alinhar as ações da etapa.
 * Exemplo: `<RodapeFormulario><Botao variante="secundario" icone="chevron_left">Voltar</Botao><Botao type="submit">Continuar</Botao></RodapeFormulario>`
 */
export function RodapeFormulario({ children, className = '' }: RodapeFormularioProps) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-linha pt-5 ${className}`}
    >
      {children}
    </div>
  );
}
