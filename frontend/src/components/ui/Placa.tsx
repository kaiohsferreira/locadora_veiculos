export interface PlacaProps {
  /** Texto da placa, como vem do cadastro (ex.: "BRA2E19"). Use `formatarPlaca` de `@/lib/formatters` antes, se preciso. */
  placa: string;
  className?: string;
}

/**
 * Placa do veículo (`.pl` do protótipo): caixa branca com borda preta, faixa azul no topo e texto em negrito com espaço
 * entre as letras. Para que serve: mostrar a placa em listas, cartões e detalhes. Exemplo: `<Placa placa={veiculo.placa} />`.
 */
export function Placa({ placa, className = '' }: PlacaProps) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-miudo border-[1.5px] border-t-[5px] border-preto border-t-placa-azul bg-branco px-2 pb-px pt-0.5 text-apoio-leitura font-bold tracking-[0.06em] text-preto ${className}`}
    >
      {placa}
    </span>
  );
}
