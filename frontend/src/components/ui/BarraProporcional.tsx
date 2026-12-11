import type { CSSProperties } from 'react';
import { CLASSES_BARRA_SITUACAO, CLASSES_BOLINHA_SITUACAO, type SituacaoVisual } from './situacoes';

export interface ParteBarra {
  /** Identificador da parte (chave do React). */
  chave: string;
  /** Nome da parte na legenda (ex.: "Locados"). */
  rotulo: string;
  /** Quantidade usada para a largura proporcional. Zero não aparece na faixa, mas continua na legenda. */
  valor: number;
  /** Situação que dá a cor da parte. */
  situacao: SituacaoVisual;
  /** Valor já formatado para a legenda (ex.: "137 (68,5%)"). Quem chama formata, com `@/lib/formatters`. */
  textoValor: string;
}

export interface BarraProporcionalProps {
  partes: readonly ParteBarra[];
  /** Nome do gráfico para leitores de tela (ex.: "Situação da frota"). A legenda em texto é sempre mostrada. */
  rotuloGrafico: string;
  className?: string;
}

/**
 * Faixa proporcional de 14 px dividida nas cores das situações, sempre com legenda em texto embaixo. Para que serve: mostrar
 * a divisão de um total (frota por situação). Não tem classe no protótipo (é a barra do topo da tela da frota). Cor nunca é
 * o único sinal: a legenda diz o nome e o valor de cada parte. É uma `figure` com `aria-label`, sem `legend`. Exemplo:
 * `<BarraProporcional rotuloGrafico="Situação da frota" partes={[{ chave: 'l', rotulo: 'Locados', valor: 137, situacao: 'neutra', textoValor: '137' }]} />`.
 */
export function BarraProporcional({ partes, rotuloGrafico, className = '' }: BarraProporcionalProps) {
  return (
    <figure aria-label={rotuloGrafico} className={`m-0 flex min-w-0 flex-col gap-3 ${className}`}>
      <div aria-hidden="true" className="flex h-3.5 w-full gap-[2px] overflow-hidden rounded-pilula bg-cinza-medio">
        {partes
          .filter((parte) => parte.valor > 0)
          .map((parte) => {
            const largura: CSSProperties = { flexGrow: parte.valor, flexBasis: 0 };
            return <span key={parte.chave} style={largura} className={`min-w-0 ${CLASSES_BARRA_SITUACAO[parte.situacao]}`} />;
          })}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-corpo-denso text-texto-apoio-escuro">
        {partes.map((parte) => (
          <li key={parte.chave} className="flex items-center gap-2">
            <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${CLASSES_BOLINHA_SITUACAO[parte.situacao]}`} />
            <span>{parte.rotulo}</span>
            <span className="font-semibold text-preto">{parte.textoValor}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
