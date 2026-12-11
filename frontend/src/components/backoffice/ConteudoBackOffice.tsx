import type { ReactNode } from 'react';

export interface ConteudoBackOfficeProps {
  /** Blocos da página, em ordem vertical. */
  children: ReactNode;
  /** Classes extras do contêiner (use só para espaçamento; cor sai de token). */
  className?: string;
}

/**
 * Contêiner de página do back office (`.bo` do protótipo): recuo de 36 px no topo, 72 px embaixo e a margem lateral
 * da página (16 a 48 px), com os blocos numa coluna e 28 px entre eles. O `main` do layout não tem padding: cada página
 * monta este contêiner, porque algumas abrem com uma faixa preta de ponta a ponta (fora dele). Exemplo:
 * `<ConteudoBackOffice><CabecalhoPaginaBackOffice titulo="Frota" /><ListaVeiculos /></ConteudoBackOffice>`.
 */
export function ConteudoBackOffice({ children, className = '' }: ConteudoBackOfficeProps) {
  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-7 px-margem-pagina pb-[4.5rem] pt-9 ${className}`}>{children}</div>
  );
}
