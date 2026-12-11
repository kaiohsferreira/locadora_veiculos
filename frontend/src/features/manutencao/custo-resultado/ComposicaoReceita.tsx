import { useId, type CSSProperties } from 'react';
import {
  MENSAGEM_CUSTO_COMPOSICAO_LOCACOES,
  MENSAGEM_CUSTO_COMPOSICAO_SEMINOVOS,
  MENSAGEM_CUSTO_COMPOSICAO_TITULO,
  mensagemCustoBarraComposicao,
} from '@/lib/mensagensCustoResultadoFrota';
import { larguraDasBarras, textoPercentual } from '@/features/manutencao/custo-resultado/regrasCustoResultado';
import type { ReturnCustoResultadoFrotaVO } from '@/types/custoResultadoFrota';

export interface ComposicaoReceitaProps {
  /** Só é montada quando o cargo vê valores (a composição vem da receita). */
  dados: ReturnCustoResultadoFrotaVO;
}

/**
 * Composição da receita (protótipo BoCustos.html): uma faixa de 14 px dividida entre locações (preto) e seminovos (cinza),
 * com a legenda em texto e o percentual de cada parte. A faixa é uma figura com nome acessível; a legenda diz o mesmo.
 */
export function ComposicaoReceita({ dados }: ComposicaoReceitaProps) {
  const idTitulo = useId();
  const larguras = larguraDasBarras(dados);
  const percentualLocacoes = textoPercentual(dados.percentualLocacoes);
  const percentualSeminovos = textoPercentual(dados.percentualSeminovos);
  const nomeGrafico = [
    mensagemCustoBarraComposicao(MENSAGEM_CUSTO_COMPOSICAO_LOCACOES, percentualLocacoes),
    mensagemCustoBarraComposicao(MENSAGEM_CUSTO_COMPOSICAO_SEMINOVOS, percentualSeminovos),
  ].join(' ');

  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-3">
      <h3 id={idTitulo} className="text-subtitulo text-preto">
        {MENSAGEM_CUSTO_COMPOSICAO_TITULO}
      </h3>
      <figure aria-label={nomeGrafico} className="m-0 flex h-3.5 w-full gap-[3px] overflow-hidden rounded-pilula">
        <span aria-hidden="true" style={larguraParte(larguras.locacoes)} className="min-w-0 bg-preto" />
        <span aria-hidden="true" style={larguraParte(larguras.seminovos)} className="min-w-0 bg-borda-campo" />
      </figure>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-corpo-denso text-texto-apoio-escuro">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-preto" />
          <span>{MENSAGEM_CUSTO_COMPOSICAO_LOCACOES}</span>
          <strong className="font-semibold text-preto">{percentualLocacoes}</strong>
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-borda-campo" />
          <span>{MENSAGEM_CUSTO_COMPOSICAO_SEMINOVOS}</span>
          <strong className="font-semibold text-preto">{percentualSeminovos}</strong>
        </li>
      </ul>
    </section>
  );
}

/** Largura proporcional de uma parte da faixa, pelo percentual do servidor (zero quando não há receita). */
function larguraParte(percentual: number): CSSProperties {
  return { flexGrow: percentual, flexBasis: 0 };
}
