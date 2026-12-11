import type { ReactNode } from 'react';
import { IndicadoresBackOffice, type ItemIndicadorBackOffice } from '@/components/backoffice';
import { EstadoErro, Esqueleto } from '@/components/ui';
import { VALOR_AUSENTE } from '@/lib/formatters';
import {
  MENSAGEM_CARREGANDO,
  MENSAGEM_FINANCEIRO_CARTAO_A_RECEBER,
  MENSAGEM_FINANCEIRO_CARTAO_EM_ATRASO,
  MENSAGEM_FINANCEIRO_CARTAO_RECEBIDO,
  MENSAGEM_FINANCEIRO_CARTAO_TICKET,
  MENSAGEM_FINANCEIRO_LINHA_TICKET,
  MENSAGEM_FINANCEIRO_LINK_COBRAR,
  MENSAGEM_FINANCEIRO_NOME_RESUMO,
} from '@/lib/mensagens';
import {
  textoLinhaAReceber,
  textoLinhaEmAtraso,
  textoLinhaRecebido,
} from '@/features/financeiro/painel/regrasPainelFinanceiro';
import { BarraRecebimentoFinanceiro } from '@/features/financeiro/painel/componentes/BarraRecebimentoFinanceiro';
import type { RespostaIndicadoresFinanceiros } from '@/types/painelFinanceiro';

export interface CartoesIndicadoresFinanceirosProps {
  indicadores: RespostaIndicadoresFinanceiros | undefined;
  carregando: boolean;
  /** Erro sem dados para mostrar. */
  erro: boolean;
  mensagemErro: string | null;
  tentando: boolean;
  aoTentarNovamente: () => void;
}

/**
 * Resumo do mês (protótipo BoFinanceiro): a faixa de três partes e a linha de quatro números (Em atraso, A receber no mês,
 * Recebido no mês e Ticket médio, nesta ordem), com o número em destaque e a linha de apoio embaixo. O número "Em atraso" fica em vermelho e
 * tem o link "Ver quem cobrar", que leva à tabela de títulos. Enquanto carrega, mostra esqueletos; em erro, o aviso.
 */
export function CartoesIndicadoresFinanceiros({
  indicadores,
  carregando,
  erro,
  mensagemErro,
  tentando,
  aoTentarNovamente,
}: CartoesIndicadoresFinanceirosProps) {
  if (erro) {
    return (
      <div className="rounded-painel border border-linha">
        <EstadoErro mensagem={mensagemErro ?? undefined} aoTentarNovamente={aoTentarNovamente} tentando={tentando} />
      </div>
    );
  }

  const esqueletoValor = <Esqueleto className="h-8 w-32" />;
  const esqueletoApoio = <Esqueleto className="h-4 w-3/4" />;
  const valorOuEsqueleto = (valor: string | undefined): ReactNode => {
    if (valor !== undefined) return valor;
    return carregando ? esqueletoValor : VALOR_AUSENTE;
  };

  // Ordem do protótipo BoFinanceiro: Em atraso, A receber no mês, Recebido no mês, Ticket médio.
  const itens: readonly ItemIndicadorBackOffice[] = [
    {
      chave: 'em-atraso',
      rotulo: MENSAGEM_FINANCEIRO_CARTAO_EM_ATRASO,
      valor: valorOuEsqueleto(indicadores?.emAtrasoStr),
      destaque: true,
      apoio: indicadores ? (
        <>
          {textoLinhaEmAtraso(indicadores.quantidadeEmAtraso)}.{' '}
          <a
            href="#titulos"
            className="inline-flex min-h-11 items-center font-semibold text-preto underline underline-offset-[3px] hover:text-texto-secundario"
          >
            {MENSAGEM_FINANCEIRO_LINK_COBRAR}
          </a>
        </>
      ) : carregando ? (
        esqueletoApoio
      ) : undefined,
    },
    {
      chave: 'a-receber',
      rotulo: MENSAGEM_FINANCEIRO_CARTAO_A_RECEBER,
      valor: valorOuEsqueleto(indicadores?.aReceberStr),
      apoio: indicadores ? textoLinhaAReceber(indicadores.quantidadeAReceber) : carregando ? esqueletoApoio : undefined,
    },
    {
      chave: 'recebido',
      rotulo: MENSAGEM_FINANCEIRO_CARTAO_RECEBIDO,
      valor: valorOuEsqueleto(indicadores?.recebidoStr),
      apoio: indicadores ? textoLinhaRecebido(indicadores.quantidadeRecebido) : carregando ? esqueletoApoio : undefined,
    },
    {
      chave: 'ticket',
      rotulo: MENSAGEM_FINANCEIRO_CARTAO_TICKET,
      valor: valorOuEsqueleto(indicadores?.ticketMedioStr),
      apoio: indicadores ? MENSAGEM_FINANCEIRO_LINHA_TICKET : carregando ? esqueletoApoio : undefined,
    },
  ];

  return (
    <section aria-label={MENSAGEM_FINANCEIRO_NOME_RESUMO} aria-busy={carregando || undefined} className="flex flex-col gap-4">
      {carregando && <output className="sr-only">{MENSAGEM_CARREGANDO}</output>}
      {indicadores !== undefined && (
        <BarraRecebimentoFinanceiro
          recebido={indicadores.recebidoValor}
          aReceber={indicadores.aReceberValor}
          emAtraso={indicadores.emAtrasoValor}
        />
      )}
      <IndicadoresBackOffice itens={itens} />
    </section>
  );
}
