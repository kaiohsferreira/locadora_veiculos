import type { ReactNode } from 'react';

export interface LinhaFormularioProps {
  /** Campos da linha. Cada filho divide a linha com os outros, com no mínimo 220 px (quebra no celular). */
  children: ReactNode;
  className?: string;
}

/**
 * Linha de campos do formulário do back office (`.fr` e `.fg` do protótipo): os filhos ocupam a linha em partes iguais,
 * com no mínimo 220 px cada, e quebram para a linha de baixo quando não cabem. Exemplo:
 * `<LinhaFormulario><Campo rotulo="Placa" /><Campo rotulo="Chassi" /></LinhaFormulario>`.
 */
export function LinhaFormulario({ children, className = '' }: LinhaFormularioProps) {
  return (
    <div className={`flex flex-wrap gap-x-4 gap-y-5 [&>*]:min-w-0 [&>*]:flex-[1_1_220px] ${className}`}>{children}</div>
  );
}
