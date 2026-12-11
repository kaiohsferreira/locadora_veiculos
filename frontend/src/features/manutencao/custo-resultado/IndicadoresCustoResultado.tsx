import { useId, type CSSProperties } from 'react';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_CUSTO_BLOCO_CORRETIVAS,
  MENSAGEM_CUSTO_BLOCO_CORRETIVAS_PLURAL,
  MENSAGEM_CUSTO_BLOCO_PREVENTIVAS,
  MENSAGEM_CUSTO_BLOCO_PREVENTIVAS_PLURAL,
  MENSAGEM_CUSTO_CARTAO_IMOBILIZACAO,
  MENSAGEM_CUSTO_CARTAO_TICKET,
  MENSAGEM_CUSTO_DURACAO_MEDIA,
  MENSAGEM_CUSTO_TEMPO_MEDIO,
  mensagemCustoParadosPorTipo,
  mensagemCustoRotuloAbertasDoTipo,
  mensagemCustoVeiculosDaFrota,
} from '@/lib/mensagensCustoResultadoFrota';
import {
  textoDuracaoMedia,
  textoPercentual,
  textoTempoMedioOficina,
  valorOuAusente,
} from '@/features/manutencao/custo-resultado/regrasCustoResultado';
import type { ReturnCustoResultadoFrotaVO } from '@/types/custoResultadoFrota';

export interface IndicadoresCustoResultadoProps {
  /** Números do período. Ausente enquanto a primeira consulta não chega ou quando ela falha (o bloco principal mostra). */
  dados: ReturnCustoResultadoFrotaVO | undefined;
}

/**
 * Coluna da direita (protótipo BoCustos.html): painel preto com os veículos parados na oficina agora, o tempo médio e as
 * duas linhas de ticket e duração do contrato (só para quem vê valores). A divisão entre preventivas e corretivas é a de
 * ordens abertas do servidor; ela coincide com a de veículos quando cada veículo tem uma ordem aberta.
 */
export function IndicadoresCustoResultado({ dados }: IndicadoresCustoResultadoProps) {
  const idParados = useId();
  if (dados === undefined) return null;

  const preventivas = dados.ordensAbertasPreventivas;
  const corretivas = dados.ordensAbertasCorretivas;
  const preventivasTexto = formatarNumero(preventivas);
  const corretivasTexto = formatarNumero(corretivas);

  return (
    <aside className="flex min-w-0 flex-col gap-6">
      <section aria-labelledby={idParados} className="flex flex-col gap-4 rounded-painel bg-preto p-6 text-branco">
        <h2 id={idParados} className="text-subtitulo">
          {MENSAGEM_CUSTO_CARTAO_IMOBILIZACAO}
        </h2>
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-numero-painel largura-125">{formatarNumero(dados.veiculosEmManutencao)}</span>
          <span className="text-corpo-denso text-sobre-preto-secundario">
            {mensagemCustoVeiculosDaFrota(dados.veiculosEmManutencao, textoPercentual(dados.percentualFrotaEmManutencao))}
          </span>
        </p>

        <figure
          aria-label={mensagemCustoParadosPorTipo(preventivasTexto, corretivasTexto)}
          className="m-0 flex h-2.5 w-full gap-[3px] overflow-hidden rounded-pilula"
        >
          <span aria-hidden="true" style={larguraParte(preventivas)} className="min-w-0 bg-branco" />
          <span aria-hidden="true" style={larguraParte(corretivas)} className="min-w-0 bg-situacao-pendente-bolinha" />
        </figure>
        <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-corpo-denso text-sobre-preto-secundario">
          <span>
            <strong className="font-semibold text-branco">{preventivasTexto}</strong>{' '}
            {mensagemCustoRotuloAbertasDoTipo(preventivas, MENSAGEM_CUSTO_BLOCO_PREVENTIVAS, MENSAGEM_CUSTO_BLOCO_PREVENTIVAS_PLURAL)}
          </span>
          <span>
            <strong className="font-semibold text-branco">{corretivasTexto}</strong>{' '}
            {mensagemCustoRotuloAbertasDoTipo(corretivas, MENSAGEM_CUSTO_BLOCO_CORRETIVAS, MENSAGEM_CUSTO_BLOCO_CORRETIVAS_PLURAL)}
          </span>
        </p>

        <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-preto-borda pt-4 text-corpo-denso text-sobre-preto-secundario">
          <span>{MENSAGEM_CUSTO_TEMPO_MEDIO}</span>
          <strong className="font-semibold text-branco">
            {textoTempoMedioOficina(dados.tempoMedioOficinaDias, valorOuAusente(dados.tempoMedioOficinaStr))}
          </strong>
        </p>
      </section>

      {dados.valoresVisiveis && (
        <dl className="flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-linha py-3">
            <dt className="text-texto-secundario">{MENSAGEM_CUSTO_CARTAO_TICKET}</dt>
            <dd className="font-semibold text-preto">{valorOuAusente(dados.ticketMedioLocacaoStr)}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-linha py-3">
            <dt className="text-texto-secundario">{MENSAGEM_CUSTO_DURACAO_MEDIA}</dt>
            <dd className="font-semibold text-preto">
              {textoDuracaoMedia(dados.duracaoMediaDiarias, dados.duracaoMediaDiariasStr)}
            </dd>
          </div>
        </dl>
      )}
    </aside>
  );
}

/** Largura proporcional de uma parte da faixa de veículos parados (zero quando não há ordens abertas). */
function larguraParte(quantidade: number): CSSProperties {
  return { flexGrow: quantidade, flexBasis: 0 };
}
