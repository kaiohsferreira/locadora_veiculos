export interface EsqueletoProps {
  /** Tamanho e forma via classes do Tailwind (ex.: "h-4 w-32", "h-24 w-full"). */
  className?: string;
}

/**
 * Bloco de carregamento (skeleton). Para que serve: marcar, no lugar do conteúdo, o que está chegando. Usa só o pulso do
 * Tailwind com `motion-safe`, então quem pede movimento reduzido vê o bloco parado. Não tem classe no protótipo.
 * Exemplo: `<Esqueleto className="h-4 w-40" />`.
 */
export function Esqueleto({ className = 'h-4 w-full' }: EsqueletoProps) {
  return <div className={`rounded-controle bg-linha motion-safe:animate-pulse ${className}`} aria-hidden="true" />;
}
