import type { ReactNode } from 'react';

export interface BarraCamposGaragemProps {
  /** Campos e botão da barra. */
  children: ReactNode;
  /** Classes extras do contêiner (ex.: largura). Opcional. */
  className?: string;
}

/**
 * Barra escura horizontal com os campos sobre a foto da garagem (protótipo Acesso.html: fundo preto a 94%, borda de
 * `preto-superficie-alta`, canto de 14 px e um brilho laranja no topo). Em telas menores que `xl` os campos empilham
 * em coluna; a partir de `xl` ficam numa linha. Acrescentado em 11/12/2026.
 */
export function BarraCamposGaragem({ children, className = '' }: BarraCamposGaragemProps) {
  return (
    <div className={`relative rounded-barra border border-preto-superficie-alta bg-preto/[0.94] px-5 pb-5 pt-[18px] ${className}`}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-px left-[22px] right-[46%] h-0.5 rounded-brilho bg-gradient-to-r from-acento-brilho to-acento-brilho/0 shadow-brilho-acento"
      />
      {children}
    </div>
  );
}
