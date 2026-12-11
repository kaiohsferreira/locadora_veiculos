export interface OpcaoRapida {
  /** Valor da opção (usado em `valor` e `aoMudar`). */
  valor: string;
  /** Texto do botão (ex.: "Hoje"). */
  rotulo: string;
}

export interface BotoesRapidosProps {
  opcoes: readonly OpcaoRapida[];
  /** Valor da opção escolhida. */
  valor: string;
  aoMudar: (valor: string) => void;
  /** Nome do grupo para leitores de tela (ex.: "Período"). */
  rotuloGrupo: string;
  className?: string;
}

/**
 * Botões rápidos (`.qk` do protótipo): pílulas de 44 px com borda cinza; a escolhida fica preta e vem com `aria-pressed`.
 * Para que serve: atalhos de um só toque (ex.: "Hoje", "7 dias", "30 dias"). Exemplo:
 * `<BotoesRapidos rotuloGrupo="Período" valor={periodo} aoMudar={setPeriodo} opcoes={[{ valor: 'hoje', rotulo: 'Hoje' }]} />`.
 */
export function BotoesRapidos({ opcoes, valor, aoMudar, rotuloGrupo, className = '' }: BotoesRapidosProps) {
  return (
    <fieldset className={`m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0 ${className}`}>
      <legend className="sr-only">{rotuloGrupo}</legend>
      {opcoes.map((opcao) => (
        <button
          key={opcao.valor}
          type="button"
          aria-pressed={opcao.valor === valor}
          onClick={() => aoMudar(opcao.valor)}
          className="min-h-11 rounded-pilula border border-linha-cinza bg-branco px-4 text-corpo-denso font-medium text-preto transition-colors motion-reduce:transition-none enabled:hover:border-preto aria-pressed:border-preto aria-pressed:bg-preto aria-pressed:font-semibold aria-pressed:text-branco"
        >
          {opcao.rotulo}
        </button>
      ))}
    </fieldset>
  );
}
