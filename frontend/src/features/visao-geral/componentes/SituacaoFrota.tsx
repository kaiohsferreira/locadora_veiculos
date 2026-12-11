import { Link } from 'react-router-dom';
import { Esqueleto, Icone } from '@/components/ui';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_VISAO_ABRIR_GESTAO_FROTA,
  MENSAGEM_VISAO_FROTA_SITUACAO,
  MENSAGEM_VISAO_VER,
  mensagemVisaoLinhaFrota,
} from '@/lib/mensagensPainel';
import { MENSAGEM_PAINEL_FROTA_TITULO } from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import type { StatusVeiculo } from '@/types/enums';
import type { RespostaVisaoGeral } from '@/types/painel';
import { montarFraseFrota, percentualSemSinal, type TrechoFrase } from '@/features/visao-geral/frases';
import { montarLegendaFrota, type LinhaSituacaoFrota } from '@/features/visao-geral/frota';

/** Cor da bolinha e da barra de cada situação: os tokens de situação do desenho (reservado usa a cor da barra). */
const COR_SITUACAO: Readonly<Record<StatusVeiculo, { bolinha: string; barra: string }>> = {
  DISPONIVEL: { bolinha: 'bg-situacao-disponivel-bolinha', barra: 'bg-situacao-disponivel-bolinha' },
  RESERVADO: { bolinha: 'bg-situacao-reservada-barra', barra: 'bg-situacao-reservada-barra' },
  LOCADO: { bolinha: 'bg-situacao-neutra-bolinha', barra: 'bg-situacao-neutra-bolinha' },
  MANUTENCAO: { bolinha: 'bg-situacao-pendente-bolinha', barra: 'bg-situacao-pendente-bolinha' },
  VENDIDO: { bolinha: 'bg-situacao-neutra-bolinha', barra: 'bg-situacao-neutra-bolinha' },
  BAIXADO: { bolinha: 'bg-situacao-neutra-bolinha', barra: 'bg-situacao-neutra-bolinha' },
};

export interface SituacaoFrotaProps {
  /** Resposta do painel. Ausente enquanto a consulta carrega. */
  dados: RespostaVisaoGeral | undefined;
}

/**
 * Situação da frota em operação (desenho da tela 39): uma frase com a ocupação e uma linha por situação, com a
 * quantidade, uma barra proporcional e o link "Ver" (a linha inteira é o link). Sem gráfico: a barra é só a proporção.
 */
export function SituacaoFrota({ dados }: SituacaoFrotaProps) {
  if (dados === undefined) {
    return (
      <section aria-labelledby="titulo-situacao-frota" aria-busy="true" className="flex min-w-0 flex-1 basis-[480px] flex-col gap-4 border-t border-linha pt-6">
        <h2 id="titulo-situacao-frota" className="text-titulo-secao text-preto">
          {MENSAGEM_PAINEL_FROTA_TITULO}
        </h2>
        <Esqueleto className="h-6 w-full" />
        <Esqueleto className="h-16 w-full" />
        <Esqueleto className="h-16 w-full" />
      </section>
    );
  }

  const linhas = montarLegendaFrota(dados.frotaPorSituacao);
  const frase = montarFraseFrota(dados);
  return (
    <section aria-labelledby="titulo-situacao-frota" className="flex min-w-0 flex-1 basis-[480px] flex-col border-t border-linha pt-6">
      <div className="flex flex-col gap-1 pb-4">
        <h2 id="titulo-situacao-frota" className="text-titulo-secao text-preto">
          {MENSAGEM_PAINEL_FROTA_TITULO}
        </h2>
        <p className="text-corpo text-texto-apoio-escuro">
          {frase.map((trecho, indice) => (
            <TrechoFraseFrota key={indice} trecho={trecho} />
          ))}
        </p>
      </div>

      <ul className="flex flex-col border-b border-linha">
        {linhas.map((linha) => (
          <LinhaFrota key={linha.situacao} linha={linha} />
        ))}
      </ul>

      <Link
        to={CAMINHOS.frota}
        className="mt-1 inline-flex min-h-11 items-center gap-1 self-start text-apoio-leitura font-semibold text-preto hover:underline"
      >
        {MENSAGEM_VISAO_ABRIR_GESTAO_FROTA}
        <Icone nome="chevron_right" tamanho={18} />
      </Link>
    </section>
  );
}

interface LinhaFrotaProps {
  linha: LinhaSituacaoFrota;
}

/** Uma situação: bolinha e rótulo (com o apoio), quantidade, barra, percentual e "Ver" (a linha inteira é o link). */
function LinhaFrota({ linha }: LinhaFrotaProps) {
  const textos = MENSAGEM_VISAO_FROTA_SITUACAO[linha.situacao];
  const percentual = percentualSemSinal(linha.percentual);
  const cor = COR_SITUACAO[linha.situacao];
  return (
    <li className="border-t border-linha">
      <Link
        to={CAMINHOS.frota}
        aria-label={mensagemVisaoLinhaFrota(textos?.rotulo ?? linha.rotulo, linha.quantidade, percentual)}
        className="flex min-h-20 flex-wrap items-center gap-x-5 gap-y-2 py-3 text-preto hover:bg-cinza-claro focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-acento"
      >
        <span className="flex min-w-[180px] flex-[1_1_180px] items-start gap-3">
          <span aria-hidden="true" className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${cor.bolinha}`} />
          <span className="flex min-w-0 flex-col">
            <span className="text-destaque-linha text-preto">{textos?.rotulo ?? linha.rotulo}</span>
            <span className="text-corpo-denso text-texto-secundario">{textos?.apoio ?? ''}</span>
          </span>
        </span>
        <span aria-hidden="true" className="w-16 shrink-0 text-right text-indicador-backoffice largura-125 tabular-nums text-preto">
          {formatarNumero(linha.quantidade)}
        </span>
        <span aria-hidden="true" className="flex min-w-[120px] flex-[1_1_120px] items-center gap-2.5">
          <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-cinza-medio">
            <span className={`absolute inset-y-0 left-0 rounded-full ${cor.barra}`} style={{ width: `${linha.percentual}%` }} />
          </span>
          <span className="w-12 shrink-0 text-right text-corpo-denso text-texto-secundario">{percentual}</span>
        </span>
        <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-corpo-denso font-semibold text-preto">
          {MENSAGEM_VISAO_VER}
          <Icone nome="chevron_right" tamanho={16} />
        </span>
      </Link>
    </li>
  );
}

function TrechoFraseFrota({ trecho }: { trecho: TrechoFrase }) {
  if (trecho.negrito !== true) return <>{trecho.texto}</>;
  return <strong className="whitespace-nowrap font-bold text-preto">{trecho.texto}</strong>;
}
