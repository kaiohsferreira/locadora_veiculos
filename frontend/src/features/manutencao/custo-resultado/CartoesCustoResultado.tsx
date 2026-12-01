import type { ReactNode } from 'react';
import { EstadoErro, Esqueleto, Icone } from '@/components/ui';
import { sentidoVariacao } from '@/lib/formatadoresPainel';
import { formatarNumero } from '@/lib/formatters';
import { MENSAGEM_CARREGANDO } from '@/lib/mensagens';
import {
  MENSAGEM_CUSTO_BLOCO_CORRETIVAS,
  MENSAGEM_CUSTO_BLOCO_PREVENTIVAS,
  MENSAGEM_CUSTO_CARTAO_CUSTO,
  MENSAGEM_CUSTO_CARTAO_FATURAMENTO,
  MENSAGEM_CUSTO_CARTAO_IMOBILIZACAO,
  MENSAGEM_CUSTO_CARTAO_TICKET,
  MENSAGEM_CUSTO_DURACAO_MEDIA,
  MENSAGEM_CUSTO_ERRO_ATUALIZAR,
  MENSAGEM_CUSTO_ERRO_CARTOES,
  MENSAGEM_CUSTO_LINHA_CORRETIVA,
  MENSAGEM_CUSTO_LINHA_LOCACOES,
  MENSAGEM_CUSTO_LINHA_PREVENTIVA,
  MENSAGEM_CUSTO_LINHA_SEMINOVOS,
  MENSAGEM_CUSTO_SECAO_INDICADORES,
  MENSAGEM_CUSTO_TEMPO_MEDIO,
  MENSAGEM_CUSTO_TENTAR_NOVAMENTE,
  mensagemCustoDaReceita,
  mensagemCustoUnidades,
  mensagemCustoVeiculosDaFrota,
  mensagemCustoVsAnterior,
} from '@/lib/mensagensCustoResultadoFrota';
import {
  avisoPeriodoVazio,
  cartoesVisiveis,
  mostrarSeloReceita,
  textoDuracaoMedia,
  textoPercentual,
  textoTempoMedioOficina,
  textoVariacao,
  valorOuAusente,
} from '@/features/manutencao/custo-resultado/regrasCustoResultado';
import type { ReturnCustoResultadoFrotaVO } from '@/types/custoResultadoFrota';

export interface CartoesCustoResultadoProps {
  /** Números do período. Ausente enquanto a primeira consulta não chegou (ou quando ela falhou). */
  dados: ReturnCustoResultadoFrotaVO | undefined;
  /** Mensagem do erro quando não há números para mostrar. Nulo quando não há erro. */
  mensagemErro: string | null;
  /** Uma nova tentativa do mesmo período falhou: os números anteriores continuam na tela. */
  atualizacaoFalhou: boolean;
  tentando: boolean;
  aoTentarNovamente: () => void;
}

/**
 * Grade de quatro cartões do desenho 10. Faturamento e ticket só aparecem para quem vê valores (valoresVisiveis); os
 * outros dois aparecem para todos. A grade continua de quatro colunas.
 */
export function CartoesCustoResultado({
  dados,
  mensagemErro,
  atualizacaoFalhou,
  tentando,
  aoTentarNovamente,
}: CartoesCustoResultadoProps) {
  if (dados === undefined) {
    if (mensagemErro !== null) {
      return (
        <div className="rounded-cartao bg-branco shadow-sm">
          <EstadoErro
            titulo={MENSAGEM_CUSTO_ERRO_CARTOES}
            mensagem={mensagemErro}
            aoTentarNovamente={aoTentarNovamente}
            tentando={tentando}
          />
        </div>
      );
    }
    return <EsqueletoCartoes />;
  }

  const visiveis = cartoesVisiveis(dados.valoresVisiveis);
  const aviso = avisoPeriodoVazio(dados);

  return (
    <section aria-label={MENSAGEM_CUSTO_SECAO_INDICADORES} aria-busy={tentando || undefined} className="flex flex-col gap-4">
      {atualizacaoFalhou && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-cartao bg-branco px-4 py-2 shadow-sm">
          <Icone nome="error" tamanho={18} className="text-status-perigo" />
          <span className="text-apoio text-status-perigo">{MENSAGEM_CUSTO_ERRO_ATUALIZAR}</span>
          <button
            type="button"
            onClick={aoTentarNovamente}
            disabled={tentando}
            className="inline-flex h-8 items-center rounded-sm bg-steel-fundo px-3 text-rotulo font-semibold text-texto-desenho transition-colors hover:bg-steel-alto disabled:cursor-not-allowed disabled:opacity-60"
          >
            {MENSAGEM_CUSTO_TENTAR_NOVAMENTE}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {visiveis.includes('faturamento') && <CartaoFaturamento dados={dados} />}
        {visiveis.includes('ticket') && <CartaoTicket dados={dados} />}
        {visiveis.includes('custo') && <CartaoCusto dados={dados} />}
        {visiveis.includes('imobilizacao') && <CartaoImobilizacao dados={dados} />}
      </div>

      {aviso !== null && (
        <p className="rounded-cartao bg-branco px-4 py-3 text-apoio text-texto-apoio shadow-sm">{aviso}</p>
      )}
    </section>
  );
}

/** Esqueleto dos quatro cartões enquanto a primeira consulta não chega. */
function EsqueletoCartoes() {
  return (
    <section aria-label={MENSAGEM_CUSTO_SECAO_INDICADORES} aria-busy="true" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <span className="sr-only">{MENSAGEM_CARREGANDO}</span>
      {[0, 1, 2, 3].map((indice) => (
        <div key={indice} className="flex flex-col gap-3 rounded-cartao bg-branco p-4 shadow-sm">
          <Esqueleto className="h-3 w-24" />
          <Esqueleto className="h-9 w-40" />
          <Esqueleto className="h-4 w-full" />
        </div>
      ))}
    </section>
  );
}

/** Ícone do cartão em caixa 40px. `classeFundo` vazia = sem caixa colorida. */
function IconeCartao({ nome, classeFundo, classeIcone }: { nome: string; classeFundo: string; classeIcone: string }) {
  return (
    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm ${classeFundo}`}>
      <Icone nome={nome} tamanho={22} className={classeIcone} />
    </div>
  );
}

interface CartaoBaseProps {
  rotulo: string;
  valor: string;
  icone: ReactNode;
  detalhe?: ReactNode;
  rodape?: ReactNode;
  /** Círculo desfocado decorativo no canto (só o cartão de faturamento tem, como no desenho). */
  brilho?: ReactNode;
}

/** Cartão padrão do desenho: rótulo em caixa alta, valor grande, linha de detalhe e faixa de baixo opcional. */
function CartaoBase({ rotulo, valor, icone, detalhe, rodape, brilho }: CartaoBaseProps) {
  return (
    <div className="group relative flex flex-col justify-between overflow-hidden rounded-cartao bg-branco p-4 shadow-sm transition-shadow hover:shadow-md">
      {brilho}
      <div className="flex items-start justify-between">
        <div className="flex min-w-0 flex-col">
          <span className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">{rotulo}</span>
          <span className="mt-1 text-titulo-documentos font-bold tracking-tight text-texto-desenho">{valor}</span>
        </div>
        {icone}
      </div>
      {detalhe !== undefined && <div className="mt-3 flex min-w-0 items-center gap-2">{detalhe}</div>}
      {rodape}
    </div>
  );
}

/** Faixa de baixo com dois valores separados por um ponto, como no desenho. Quebra linha em cartão estreito. */
function FaixaDeBaixo({ primeiro, segundo }: { primeiro: ReactNode; segundo: ReactNode }) {
  return (
    <div className="-mx-4 -mb-4 mt-4 flex min-w-0 items-center justify-between gap-2 bg-steel-fundo/60 px-4 pb-2 pt-3 text-micro">
      <span className="min-w-0 flex-1 text-texto-apoio">{primeiro}</span>
      <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-contorno-suave" />
      <span className="min-w-0 flex-1 text-right text-texto-apoio">{segundo}</span>
    </div>
  );
}

function CartaoFaturamento({ dados }: { dados: ReturnCustoResultadoFrotaVO }) {
  const sentido = sentidoVariacao(dados.variacaoFaturamentoPercentual);
  const classeSelo =
    sentido === 'queda' ? 'text-manutencao-alerta' : sentido === 'alta' ? 'text-frota-oficina' : 'text-texto-apoio';
  const iconeSelo = sentido === 'alta' ? 'trending_up' : sentido === 'queda' ? 'trending_down' : null;
  return (
    <CartaoBase
      rotulo={MENSAGEM_CUSTO_CARTAO_FATURAMENTO}
      valor={valorOuAusente(dados.faturamentoStr)}
      brilho={
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-frota-oficina-fundo/30 blur-xl transition-colors group-hover:bg-frota-oficina-fundo/50"
        />
      }
      icone={<IconeCartao nome="payments" classeFundo="bg-frota-oficina-fundo/40" classeIcone="text-frota-oficina" />}
      detalhe={
        <>
          <span className={`inline-flex shrink-0 items-center gap-0.5 rounded bg-steel-alto px-1.5 py-0.5 text-dado-tabular font-semibold ${classeSelo}`}>
            {iconeSelo !== null && <Icone nome={iconeSelo} tamanho={14} />}
            {textoVariacao(dados.variacaoFaturamentoPercentual)}
          </span>
          <span className="min-w-0 text-apoio text-texto-apoio">
            {mensagemCustoVsAnterior(
              valorOuAusente(dados.deAnteriorStr),
              valorOuAusente(dados.ateAnteriorStr),
              valorOuAusente(dados.faturamentoAnteriorStr),
            )}
          </span>
        </>
      }
      rodape={
        <FaixaDeBaixo
          primeiro={
            <>
              {MENSAGEM_CUSTO_LINHA_LOCACOES}{' '}
              <strong className="font-semibold text-texto-desenho">{valorOuAusente(dados.faturamentoLocacoesStr)}</strong>
            </>
          }
          segundo={
            <>
              {MENSAGEM_CUSTO_LINHA_SEMINOVOS}{' '}
              <strong className="font-semibold text-texto-desenho">{valorOuAusente(dados.faturamentoSeminovosStr)}</strong>
            </>
          }
        />
      }
    />
  );
}

/** Pílula com a duração média do desenho ("4,2 diárias") e o rótulo ao lado. A quantidade de locações não aparece mais. */
function CartaoTicket({ dados }: { dados: ReturnCustoResultadoFrotaVO }) {
  return (
    <CartaoBase
      rotulo={MENSAGEM_CUSTO_CARTAO_TICKET}
      valor={valorOuAusente(dados.ticketMedioLocacaoStr)}
      icone={<IconeCartao nome="receipt_long" classeFundo="bg-steel-suave" classeIcone="text-navy-profundo" />}
      detalhe={
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-steel-alto px-1.5 py-0.5 text-dado-tabular font-semibold text-texto-desenho">
            <Icone nome="date_range" tamanho={14} className="text-frota-oficina" />
            {textoDuracaoMedia(dados.duracaoMediaDiarias, dados.duracaoMediaDiariasStr)}
          </span>
          <span className="min-w-0 grow basis-24 text-apoio text-texto-apoio">{MENSAGEM_CUSTO_DURACAO_MEDIA}</span>
        </div>
      }
    />
  );
}

function CartaoCusto({ dados }: { dados: ReturnCustoResultadoFrotaVO }) {
  return (
    <CartaoBase
      rotulo={MENSAGEM_CUSTO_CARTAO_CUSTO}
      valor={valorOuAusente(dados.custoTotalStr)}
      icone={
        <IconeCartao nome="car_repair" classeFundo="bg-manutencao-custo-icone-fundo/40" classeIcone="text-navy-marinho" />
      }
      detalhe={
        mostrarSeloReceita(dados) ? (
          <span className="inline-flex min-w-0 items-center gap-1 rounded bg-steel-linha px-2 py-0.5 text-dado-tabular font-semibold text-navy-profundo">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-orange-acao" />
            {mensagemCustoDaReceita(textoPercentual(dados.percentualCustoSobreFaturamento))}
          </span>
        ) : undefined
      }
      rodape={
        <FaixaDeBaixo
          primeiro={
            <>
              {MENSAGEM_CUSTO_LINHA_PREVENTIVA}{' '}
              <strong className="font-semibold text-texto-desenho">{valorOuAusente(dados.custoPreventivaStr)}</strong>
            </>
          }
          segundo={
            <>
              {MENSAGEM_CUSTO_LINHA_CORRETIVA}{' '}
              <strong className="font-semibold text-texto-desenho">{valorOuAusente(dados.custoCorretivaStr)}</strong>
            </>
          }
        />
      }
    />
  );
}

function CartaoImobilizacao({ dados }: { dados: ReturnCustoResultadoFrotaVO }) {
  return (
    <div className="flex min-w-0 flex-col justify-between overflow-hidden rounded-cartao bg-branco p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <div className="flex min-w-0 flex-col">
          <span className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">
            {MENSAGEM_CUSTO_CARTAO_IMOBILIZACAO}
          </span>
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <span className="text-titulo-documentos font-bold tracking-tight text-texto-desenho">
              {formatarNumero(dados.veiculosEmManutencao)}
            </span>
            <span className="text-apoio text-texto-apoio">
              {mensagemCustoVeiculosDaFrota(dados.veiculosEmManutencao, textoPercentual(dados.percentualFrotaEmManutencao))}
            </span>
          </div>
        </div>
        <IconeCartao nome="warning_amber" classeFundo="bg-steel-alto" classeIcone="text-texto-desenho" />
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-1 text-apoio text-texto-apoio">
        {MENSAGEM_CUSTO_TEMPO_MEDIO}{' '}
        <strong className="font-semibold text-texto-desenho">
          {textoTempoMedioOficina(dados.tempoMedioOficinaDias, dados.tempoMedioOficinaStr)}
        </strong>
      </p>

      {/* Abaixo de xl, um bloco embaixo do outro (largura do cartão); a partir de xl, lado a lado. Palavra não quebra. */}
      <div className="mt-4 flex min-w-0 flex-col gap-2 pt-3 xl:flex-row xl:items-center">
        <div className="min-w-0 rounded bg-steel-alto p-1.5 text-center xl:flex-1 xl:basis-0">
          <div className="text-dado-tabular font-bold text-texto-desenho">
            {mensagemCustoUnidades(formatarNumero(dados.ordensAbertasPreventivas))}
          </div>
          <div className="text-micro text-texto-apoio">{MENSAGEM_CUSTO_BLOCO_PREVENTIVAS}</div>
        </div>
        <div className="min-w-0 rounded bg-manutencao-alerta-trilho p-1.5 text-center xl:flex-1 xl:basis-0">
          <div className="text-dado-tabular font-bold text-manutencao-alerta-escuro">
            {mensagemCustoUnidades(formatarNumero(dados.ordensAbertasCorretivas))}
          </div>
          <div className="text-micro text-manutencao-alerta-escuro">{MENSAGEM_CUSTO_BLOCO_CORRETIVAS}</div>
        </div>
      </div>
    </div>
  );
}
