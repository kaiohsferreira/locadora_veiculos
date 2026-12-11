import { formatarNumero } from '@/lib/formatters';
import { CLASSES_BOLINHA_SITUACAO, type SituacaoVisual } from './situacoes';

export interface OpcaoFiltro {
  /** Valor escolhido ao clicar (usado em `valor` e `aoMudar`). */
  valor: string;
  /** Texto do botão (ex.: "Disponíveis"). */
  rotulo: string;
  /** Quantidade mostrada em negrito ao lado do rótulo. Só na variante `cartoes`. Opcional. */
  contagem?: number;
  /** Percentual já formatado (ex.: "18,5%") ao lado da contagem. Só na variante `cartoes`. Opcional. */
  percentual?: string;
  /** Situação com bolinha colorida antes do rótulo (só na variante `cartoes`). Opcional. */
  situacao?: SituacaoVisual;
}

export interface FiltroSegmentadoProps {
  opcoes: readonly OpcaoFiltro[];
  /** Valor da opção escolhida. */
  valor: string;
  aoMudar: (valor: string) => void;
  /** Nome do grupo para leitores de tela (ex.: "Situação da frota"). */
  rotuloGrupo: string;
  /**
   * `segmentado` (`.sgm`: botões colados dentro de uma caixa, como "Painel | Lista") ou `cartoes` (`.fl`: botões com contagem
   * e percentual, como o resumo da frota). Padrão: segmentado.
   */
  variante?: 'segmentado' | 'cartoes';
  className?: string;
}

/**
 * Filtro em botões (`.sgm` e `.fl`). Para que serve: escolher uma visão ou um filtro de uma lista. A opção escolhida fica
 * preta e vem com `aria-pressed`. Exemplo: `<FiltroSegmentado rotuloGrupo="Situação" valor={filtro} aoMudar={setFiltro} variante="cartoes" opcoes={[{ valor: 'todas', rotulo: 'Todos', contagem: 200 }]} />`.
 */
export function FiltroSegmentado({
  opcoes,
  valor,
  aoMudar,
  rotuloGrupo,
  variante = 'segmentado',
  className = '',
}: FiltroSegmentadoProps) {
  const cartoes = variante === 'cartoes';

  return (
    <fieldset
      className={`m-0 min-w-0 border-0 p-0 ${
        cartoes
          ? `flex flex-wrap gap-2 ${className}`
          : `inline-flex rounded-bloco border border-linha-cinza bg-branco p-[3px] ${className}`
      }`}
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
            className={`group ${
              cartoes
                ? 'inline-flex min-h-11 items-center gap-2 rounded-bloco border border-linha-cinza bg-branco px-4 py-2 text-apoio-leitura text-preto transition-colors motion-reduce:transition-none enabled:hover:border-preto aria-pressed:border-preto aria-pressed:bg-preto aria-pressed:text-branco'
                : 'h-11 rounded-bloco px-4 text-apoio-leitura font-medium text-texto-secundario transition-colors motion-reduce:transition-none hover:text-preto aria-pressed:bg-preto aria-pressed:font-semibold aria-pressed:text-branco'
            }`}
          >
            {cartoes && opcao.situacao && (
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${CLASSES_BOLINHA_SITUACAO[opcao.situacao]}`}
              />
            )}
            <span>{opcao.rotulo}</span>
            {cartoes && opcao.contagem !== undefined && (
              <span className="text-contagem-filtro">{formatarNumero(opcao.contagem)}</span>
            )}
            {cartoes && opcao.percentual !== undefined && (
              <span className="text-texto-secundario group-aria-pressed:text-sobre-preto-secundario">{opcao.percentual}</span>
            )}
          </button>
        );
      })}
    </fieldset>
  );
}
