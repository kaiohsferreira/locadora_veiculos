import { useId } from 'react';
import { Icone } from '@/components/ui';
import {
  MENSAGEM_CUSTO_COMPOSICAO_DESCRICAO,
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

/** Composição da receita do desenho 10: a barra de locações e a de seminovos, com o percentual de cada uma. */
export function ComposicaoReceita({ dados }: ComposicaoReceitaProps) {
  const idTitulo = useId();
  const larguras = larguraDasBarras(dados);
  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-4 rounded-cartao bg-branco p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex min-w-0 flex-col">
          <h2 id={idTitulo} className="text-titulo-md font-bold text-texto-desenho">
            {MENSAGEM_CUSTO_COMPOSICAO_TITULO}
          </h2>
          <p className="text-apoio text-texto-apoio">{MENSAGEM_CUSTO_COMPOSICAO_DESCRICAO}</p>
        </div>
        <Icone nome="pie_chart" tamanho={24} className="shrink-0 text-contorno" />
      </div>

      {/* Largura inteira; as duas barras dividem a linha a partir de lg e empilham abaixo disso. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BarraComposicao
          rotulo={MENSAGEM_CUSTO_COMPOSICAO_LOCACOES}
          percentualTexto={textoPercentual(dados.percentualLocacoes)}
          largura={larguras.locacoes}
          classeBarra="[&::-webkit-progress-value]:bg-navy-profundo [&::-moz-progress-bar]:bg-navy-profundo"
          classeTexto="text-texto-desenho"
        />
        <BarraComposicao
          rotulo={MENSAGEM_CUSTO_COMPOSICAO_SEMINOVOS}
          percentualTexto={textoPercentual(dados.percentualSeminovos)}
          largura={larguras.seminovos}
          classeBarra="[&::-webkit-progress-value]:bg-orange-acao [&::-moz-progress-bar]:bg-orange-acao"
          classeTexto="text-frota-oficina"
        />
      </div>
    </section>
  );
}

interface BarraComposicaoProps {
  rotulo: string;
  percentualTexto: string;
  largura: number;
  classeBarra: string;
  classeTexto: string;
}

function BarraComposicao({ rotulo, percentualTexto, largura, classeBarra, classeTexto }: BarraComposicaoProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-micro">
        <span className="font-semibold text-texto-desenho">{rotulo}</span>
        <span className={`text-dado-tabular font-bold ${classeTexto}`}>{percentualTexto}</span>
      </div>
      <progress
        value={largura}
        max={100}
        aria-label={mensagemCustoBarraComposicao(rotulo, percentualTexto)}
        className={`h-2.5 w-full appearance-none overflow-hidden rounded-full border-0 bg-steel-suave [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-steel-suave [&::-webkit-progress-value]:rounded-full [&::-moz-progress-bar]:rounded-full ${classeBarra}`}
      />
    </div>
  );
}
