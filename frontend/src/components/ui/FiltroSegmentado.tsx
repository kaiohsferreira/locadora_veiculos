export interface OpcaoFiltro {
  /** Valor escolhido ao clicar (usado em `valor` e `aoMudar`). */
  valor: string;
  /** Texto do botão (ex.: "Disponíveis"). */
  rotulo: string;
}

export interface FiltroSegmentadoProps {
  opcoes: readonly OpcaoFiltro[];
  /** Valor da opção escolhida. */
  valor: string;
  aoMudar: (valor: string) => void;
  /** Nome do grupo para leitores de tela (ex.: "Situação da frota"). */
  rotuloGrupo: string;
  className?: string;
}

/**
 * Filtro em botões (`.sgm` do protótipo: botões colados dentro de uma caixa, como "Painel | Lista"). Para que serve:
 * escolher uma visão ou um filtro de uma lista. A opção escolhida fica preta e vem com `aria-pressed`.
 * Exemplo: `<FiltroSegmentado rotuloGrupo="Situação" valor={filtro} aoMudar={setFiltro} opcoes={[{ valor: 'todas', rotulo: 'Todos' }]} />`.
 */
export function FiltroSegmentado({ opcoes, valor, aoMudar, rotuloGrupo, className = '' }: FiltroSegmentadoProps) {
  return (
    <fieldset
      className={`m-0 min-w-0 border-0 p-0 inline-flex rounded-bloco border border-linha-cinza bg-branco p-[3px] ${className}`}
    >
      <legend className="sr-only">{rotuloGrupo}</legend>
      {opcoes.map((opcao) => {
        const ativo = opcao.valor === valor;
        return (
          <button
            key={opcao.valor}
            type="button"
            aria-pressed={ativo}
            onClick={() => aoMudar(opcao.valor)}
            className="group h-11 rounded-bloco px-4 text-apoio-leitura font-medium text-texto-secundario transition-colors motion-reduce:transition-none hover:text-preto aria-pressed:bg-preto aria-pressed:font-semibold aria-pressed:text-branco"
          >
            <span>{opcao.rotulo}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
