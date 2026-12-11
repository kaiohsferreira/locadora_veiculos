import type { ReactNode } from 'react';

export interface BarraAcoesFixaProps {
  /** Botões à direita (ex.: "Voltar" e "Avançar"). */
  children: ReactNode;
  className?: string;
}

/**
 * Barra fixa de ações no rodapé (`.ab` do protótipo): linha fina em cima, fundo branco, colada na base da janela, com os
 * botões alinhados à direita. Para que serve: manter voltar e avançar sempre à vista num fluxo em etapas. A barra fica no fim
 * da página quando o conteúdo é curto. Exemplo: `<BarraAcoesFixa><Botao variante="secundario">Voltar</Botao><Botao>Avançar</Botao></BarraAcoesFixa>`.
 */
export function BarraAcoesFixa({ children, className = '' }: BarraAcoesFixaProps) {
  return (
    <div
      className={`sticky bottom-0 z-10 mt-auto flex flex-wrap items-center border-t border-linha bg-branco px-[clamp(16px,3.5vw,48px)] py-3.5 ${className}`}
    >
      <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
