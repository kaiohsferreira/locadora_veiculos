import type { ReactNode } from 'react';

interface LinhaGavetaProps {
  rotulo: string;
  children: ReactNode;
}

/** Um campo da gaveta: rótulo (14 px, sem caixa alta) e valor. */
export function LinhaGaveta({ rotulo, children }: LinhaGavetaProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-corpo-denso font-semibold text-texto-secundario">{rotulo}</dt>
      <dd className="break-words text-corpo-denso text-preto">{children}</dd>
    </div>
  );
}

interface SecaoGavetaProps {
  titulo: string;
  children: ReactNode;
}

/** Bloco da gaveta com título e uma grade de campos, separado por linha fina. */
export function SecaoGaveta({ titulo, children }: SecaoGavetaProps) {
  return (
    <section className="flex flex-col gap-3 border-b border-linha px-6 py-4 last:border-b-0">
      <h3 className="text-subtitulo text-preto">{titulo}</h3>
      {children}
    </section>
  );
}
