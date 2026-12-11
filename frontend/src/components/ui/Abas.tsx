export interface AbaItem {
  /** Valor da aba (usado em `valor` e `aoMudar`). */
  valor: string;
  /** Texto da aba (ex.: "Alugar veículo"). */
  rotulo: string;
}

export interface AbasProps {
  abas: readonly AbaItem[];
  /** Valor da aba ativa. */
  valor: string;
  aoMudar: (valor: string) => void;
  /** Nome do conjunto de abas para leitores de tela (ex.: "Tipo de busca"). */
  rotuloGrupo: string;
  className?: string;
}

/**
 * Abas (`.tb` do protótipo). Para que serve: trocar de conteúdo dentro da mesma tela (ex.: "Alugar veículo" e
 * "Comprar seminovo"). Cada aba é um botão com `aria-pressed`; a ativa tem texto preto e sublinhado preto de 3 px. Exemplo:
 * `<Abas rotuloGrupo="Tipo de busca" abas={[{ valor: 'alugar', rotulo: 'Alugar veículo' }]} valor={aba} aoMudar={setAba} />`.
 */
export function Abas({ abas, valor, aoMudar, rotuloGrupo, className = '' }: AbasProps) {
  return (
    <fieldset className={`m-0 flex min-w-0 flex-wrap gap-x-7 border-0 border-b border-linha p-0 ${className}`}>
      <legend className="sr-only">{rotuloGrupo}</legend>
      {abas.map((aba) => (
        <button
          key={aba.valor}
          type="button"
          aria-pressed={aba.valor === valor}
          onClick={() => aoMudar(aba.valor)}
          className="-mb-px inline-flex min-h-12 items-center border-b-[3px] border-transparent font-semibold text-texto-secundario transition-colors motion-reduce:transition-none hover:text-preto aria-pressed:border-preto aria-pressed:text-preto"
        >
          {aba.rotulo}
        </button>
      ))}
    </fieldset>
  );
}
