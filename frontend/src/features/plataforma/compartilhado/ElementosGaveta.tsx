import type { ReactNode } from 'react';

interface LinhaGavetaProps {
  rotulo: string;
  children: ReactNode;
}

/** Um campo da gaveta: rótulo e valor (o mesmo visual da gaveta de locadoras). */
export function LinhaGaveta({ rotulo, children }: LinhaGavetaProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-legenda font-semibold uppercase tracking-wide text-texto-suave">{rotulo}</dt>
      <dd className="break-words text-corpo-denso text-texto">{children}</dd>
    </div>
  );
}

interface SecaoGavetaProps {
  titulo: string;
  children: ReactNode;
}

/** Bloco da gaveta com título e uma grade de campos. */
export function SecaoGaveta({ titulo, children }: SecaoGavetaProps) {
  return (
    <section className="flex flex-col gap-3 border-b border-borda px-6 py-4 last:border-b-0">
      <h3 className="text-corpo-denso font-semibold text-navy">{titulo}</h3>
      {children}
    </section>
  );
}
