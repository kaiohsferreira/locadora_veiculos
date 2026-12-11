import { Esqueleto, Icone } from '@/components/ui';
import { textoFaixaPendencias } from '@/features/financeiro/cliente/regrasPagamentosCliente';
import {
  MENSAGEM_PAGAMENTOS_CARTAO_LIQUIDADO,
  MENSAGEM_PAGAMENTOS_RESUMO_ROTULO,
  MENSAGEM_PAGAMENTOS_SEM_COBRANCAS_PENDENTES,
  mensagemBotaoPagarFatura,
  mensagemFaturasComVencimento,
  mensagemLiquidadoNoExercicio,
} from '@/lib/mensagens';
import type { ResumoMeusPagamentos } from '@/types/pagamentos';
import { BotaoPagar } from './BotaoPagar';

export interface CartoesResumoPagamentosProps {
  /** Resumo já carregado; nulo enquanto carrega. */
  resumo: ResumoMeusPagamentos | null;
  /** Pagar fatura: a tela decide entre abrir a gaveta da cobrança única e levar à aba Pendentes. */
  aoPagarPendencias: (gatilho: HTMLElement) => void;
  /** Busca da cobrança única em andamento. */
  buscando?: boolean;
}

/**
 * Resumo do topo (protótipo): um bloco preto com as pendências e o botão "Pagar fatura", e ao lado um bloco branco com o
 * total liquidado no ano. Sem pendência, o bloco preto diz que não há nada a pagar e o botão não aparece.
 *
 * Abaixo do valor, a linha das faturas traz o vencimento ("Vence amanhã, 12/12/2026.") quando há pendência e o servidor
 * manda os dois campos (dias e data pronta). Sem eles, a linha fica só com a quantidade.
 */
export function CartoesResumoPagamentos({ resumo, aoPagarPendencias, buscando = false }: CartoesResumoPagamentosProps) {
  const carregando = resumo === null;
  const linhaPendencia = resumo === null ? null : textoFaixaPendencias(resumo.quantidadePendentes);

  return (
    <section
      aria-label={MENSAGEM_PAGAMENTOS_RESUMO_ROTULO}
      className="flex flex-col overflow-hidden rounded-painel border border-linha md:flex-row"
    >
      <div className="flex flex-1 flex-col gap-6 bg-preto p-6 text-sobre-preto md:flex-row md:items-center md:justify-between md:gap-8 md:p-7">
        <div className="flex min-w-0 flex-col gap-2">
          {carregando ? (
            <Esqueleto className="h-5 w-64" />
          ) : linhaPendencia === null ? (
            <p className="text-apoio-leitura font-semibold text-sobre-preto">{MENSAGEM_PAGAMENTOS_SEM_COBRANCAS_PENDENTES}</p>
          ) : (
            <p className="flex items-center gap-2 font-semibold text-acento-sobre-preto">
              <Icone nome="warning" tamanho={18} />
              {linhaPendencia}
            </p>
          )}
          {carregando ? (
            <Esqueleto className="h-10 w-48" />
          ) : (
            <p className="largura-125 text-numero-grande text-sobre-preto" data-testid="total-pendente">
              {resumo.totalPendenteStr}
            </p>
          )}
          {!carregando && resumo.quantidadePendentes > 0 && (
            <p className="text-apoio-leitura text-sobre-preto-secundario">
              {mensagemFaturasComVencimento(
                resumo.quantidadePendentes,
                resumo.diasParaProximoVencimento,
                resumo.proximoVencimentoStr,
              )}
            </p>
          )}
        </div>

        {!carregando && resumo.quantidadePendentes > 0 && (
          <BotaoPagar
            variante="resumo"
            rotulo={mensagemBotaoPagarFatura(resumo.totalPendenteStr)}
            carregando={buscando}
            aoPagar={aoPagarPendencias}
          />
        )}
      </div>

      <div className="flex flex-1 flex-col justify-center gap-1 border-t border-linha p-6 md:border-l md:border-t-0 md:p-7">
        {carregando ? (
          <>
            <Esqueleto className="h-4 w-40" />
            <Esqueleto className="h-8 w-44" />
            <Esqueleto className="h-4 w-56" />
          </>
        ) : (
          <>
            <span className="text-corpo-denso font-semibold text-texto-secundario">{MENSAGEM_PAGAMENTOS_CARTAO_LIQUIDADO}</span>
            <p className="largura-125 text-valor-total text-preto" data-testid="total-liquidado">
              {resumo.totalLiquidadoAnoStr}
            </p>
            <p className="text-corpo-denso text-texto-secundario">
              {mensagemLiquidadoNoExercicio(resumo.quantidadeQuitadasAno, resumo.anoExercicio)}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
