import { useId } from 'react';
import { Botao, Icone } from '@/components/ui';
import {
  MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_OCUPACAO,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_VISTORIAS,
  mensagemReservasPainelAtualizado,
  mensagemReservasPainelComAtraso,
  mensagemReservasPainelConcluidas,
  mensagemReservasPainelEntregues,
  mensagemReservasPainelEntreguesHoje,
  mensagemPainelOcupacao,
  mensagemReservasPainelPalavraAgendadas,
  mensagemReservasPainelPalavraPrevistas,
  mensagemReservasPainelPendentes,
  mensagemReservasPainelRequerAcao,
  partesResumoDoDia,
} from '@/lib/mensagens';
import type { ResumoPainelReservas } from './regrasPainelReservas';

export interface ResumoDoDiaProps {
  /** Nome fantasia da locadora do funcionário (sessão). Sem nome, a faixa mostra só o resto. */
  nomeLocadora: string | undefined;
  resumo: ResumoPainelReservas;
  /** Data de hoje como o servidor manda (dd/MM/yyyy). */
  dataStr: string;
  /** Hora da última consulta (HH:mm). */
  atualizadoAs: string;
  /** Refaz a leitura do painel (botão "Atualizar painel"). */
  aoAtualizar: () => void;
  /** Leitura em andamento: o botão fica desabilitado. */
  atualizando: boolean;
  /**
   * Lista cortada em 200 (consulta da equipe). Então as contagens e as barras que saem da lista somem; ficam os totais que
   * o servidor manda e a ocupação.
   */
  listasCortadas?: boolean;
}

/** Caminho do arco do anel da ocupação (mesmo desenho da tela 15); o traço `pathLength=100` deixa a proporção direta. */
const CAMINHO_ANEL = 'M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831';

/**
 * Faixa do topo (nome da locadora, o resumo do dia com as vistorias e a hora da consulta, e a ocupação da frota com o
 * anel) e os três cartões de contagem: retiradas (com a barra de entregues), devoluções (concluídas e com atraso) e
 * vistorias pendentes (com a barra sobre as entregues). Cada número sai grande e a palavra ao lado.
 */
export function ResumoDoDia({
  nomeLocadora,
  resumo,
  dataStr,
  atualizadoAs,
  aoAtualizar,
  atualizando,
  listasCortadas = false,
}: ResumoDoDiaProps) {
  const idCartaoRetiradas = useId();
  const idCartaoDevolucoes = useId();
  const idCartaoVistorias = useId();
  const idOcupacao = useId();
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl bg-steel-fundo p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy text-branco">
            <Icone nome="hub" tamanho={22} />
          </span>
          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              {nomeLocadora && <span className="text-corpo-denso font-bold text-navy">{nomeLocadora}</span>}
              <span className="rounded bg-branco px-2 py-0.5 text-micro font-semibold text-status-pendente shadow-sm">
                {mensagemReservasPainelAtualizado(atualizadoAs)}
              </span>
              {/* aria-disabled (e não disabled): o foco de quem usa teclado não se perde durante a leitura. */}
              <Botao
                variante="contorno"
                tamanho="medio"
                icone="refresh"
                aria-disabled={atualizando}
                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
                onClick={() => {
                  if (!atualizando) aoAtualizar();
                }}
              >
                {MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR}
              </Botao>
            </div>
            <p className="mt-0.5 text-apoio text-texto-apoio">
              {partesResumoDoDia(resumo.retiradasTotal, dataStr, resumo.devolucoesTotal, resumo.vistoriasPendentes).map((parte, indice) => {
                if (!parte.destaque) return <span key={indice}>{parte.texto}</span>;
                const classe = parte.tom === 'laranja' ? 'font-semibold text-frota-oficina' : 'font-semibold text-texto-desenho';
                return (
                  <span key={indice} className={classe}>
                    {parte.texto}
                  </span>
                );
              })}
            </p>
          </div>
        </div>

        <section aria-labelledby={idOcupacao} className="flex items-center gap-3 md:shrink-0">
          <div className="flex flex-col items-end">
            <span id={idOcupacao} className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">
              {MENSAGEM_RESERVAS_PAINEL_CARTAO_OCUPACAO}
            </span>
            <span className="text-titulo-md font-bold text-texto-desenho tabular-nums">{resumo.taxaOcupacaoTexto}</span>
            <span className="sr-only">{mensagemPainelOcupacao(resumo.veiculosLocados, resumo.totalVeiculos)}</span>
          </div>
          <span className="flex h-12 w-12 items-center justify-center">
            <svg aria-hidden="true" viewBox="0 0 36 36" className="h-10 w-10 -rotate-90">
              <path
                pathLength={100}
                d={CAMINHO_ANEL}
                fill="none"
                stroke="currentColor"
                strokeWidth={3.5}
                className="text-steel-suave"
              />
              <path
                pathLength={100}
                d={CAMINHO_ANEL}
                fill="none"
                stroke="currentColor"
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeDasharray={`${resumo.anelOcupacao}, 100`}
                className="text-orange"
              />
            </svg>
          </span>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <section
          aria-labelledby={idCartaoRetiradas}
          className={`flex flex-col ${listasCortadas ? 'justify-start' : 'justify-between'} gap-3 rounded-xl bg-branco p-4 shadow-sm transition-shadow hover:shadow-md`}
        >
          <div className="flex items-center justify-between">
            <span id={idCartaoRetiradas} className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">
              {MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded bg-steel-fundo text-navy">
              <Icone nome="key" tamanho={18} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-titulo-hero font-bold text-texto-desenho tabular-nums">{resumo.retiradasTotal}</span>
            <span className="text-apoio font-semibold text-texto-apoio">{mensagemReservasPainelPalavraAgendadas(resumo.retiradasTotal)}</span>
          </div>
          {!listasCortadas && (
            <div className="mt-2 flex items-center justify-between pt-1 text-apoio text-texto-apoio">
              <span className="flex items-center gap-1 font-semibold text-navy">
                <span className="h-2 w-2 rounded-full bg-orange" aria-hidden="true" />
                {mensagemReservasPainelEntregues(resumo.entregues)}
              </span>
              <span className="text-dado-tabular tabular-nums text-texto-apoio/80">{mensagemReservasPainelPendentes(resumo.pendentes)}</span>
            </div>
          )}
          {/* Barra decorativa: a leitura está no texto acima ("N entregues", "N pendentes"). */}
          {!listasCortadas && (
            <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-steel-suave">
              <div className="h-full rounded-full bg-navy" style={{ width: `${resumo.progressoRetiradas}%` }} />
            </div>
          )}
        </section>

        <section
          aria-labelledby={idCartaoDevolucoes}
          className={`flex flex-col ${listasCortadas ? 'justify-start' : 'justify-between'} gap-3 rounded-xl bg-branco p-4 shadow-sm transition-shadow hover:shadow-md`}
        >
          <div className="flex items-center justify-between">
            <span id={idCartaoDevolucoes} className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">
              {MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded bg-steel-fundo text-navy">
              <Icone nome="assignment_return" tamanho={18} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-titulo-hero font-bold text-texto-desenho tabular-nums">{resumo.devolucoesTotal}</span>
            <span className="text-apoio font-semibold text-texto-apoio">{mensagemReservasPainelPalavraPrevistas(resumo.devolucoesTotal)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between pt-1 text-apoio">
            <span className="font-semibold tabular-nums text-navy">{mensagemReservasPainelConcluidas(resumo.devolucoesConcluidas)}</span>
            {!listasCortadas && (
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-status-perigo">
                <Icone nome="warning" tamanho={14} />
                {mensagemReservasPainelComAtraso(resumo.devolucoesComAtraso)}
              </span>
            )}
          </div>
          {!listasCortadas && (
            <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-steel-suave">
              <div className="h-full rounded-full bg-orange" style={{ width: `${resumo.progressoDevolucoes}%` }} />
            </div>
          )}
        </section>

        <section
          aria-labelledby={idCartaoVistorias}
          className={`flex flex-col ${listasCortadas ? 'justify-start' : 'justify-between'} gap-3 rounded-xl bg-branco p-4 shadow-sm transition-shadow hover:shadow-md`}
        >
          <div className="flex items-center justify-between">
            <span id={idCartaoVistorias} className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">
              {MENSAGEM_RESERVAS_PAINEL_CARTAO_VISTORIAS}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded bg-steel-fundo text-status-perigo">
              <Icone nome="draw" tamanho={18} />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-titulo-hero font-bold text-texto-desenho tabular-nums">{resumo.vistoriasPendentes}</span>
            <span className="text-apoio font-semibold text-status-perigo">{mensagemReservasPainelRequerAcao(resumo.vistoriasPendentes)}</span>
          </div>
          {!listasCortadas && (
            <div className="mt-2 flex items-center justify-between pt-1 text-apoio">
              <span className="font-semibold tabular-nums text-navy">{mensagemReservasPainelEntreguesHoje(resumo.entregues)}</span>
            </div>
          )}
          {!listasCortadas && (
            <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-steel-suave">
              <div className="h-full rounded-full bg-status-perigo" style={{ width: `${resumo.progressoVistorias}%` }} />
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
