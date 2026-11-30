import { Esqueleto, Icone } from '@/components/ui';
import { formatarNumero, VALOR_AUSENTE } from '@/lib/formatters';
import {
  GESTAO_VENDAS_CARTAO_MES,
  GESTAO_VENDAS_CARTAO_MES_DETALHE,
  GESTAO_VENDAS_CARTAO_PROPOSTAS,
  GESTAO_VENDAS_CARTAO_PROPOSTAS_DETALHE,
  GESTAO_VENDAS_CARTAO_TRANSFERENCIA,
  GESTAO_VENDAS_CARTAO_TRANSFERENCIA_DETALHE,
} from '@/lib/mensagensGestaoVendas';
import type { ResumoNegociacoes } from '@/types/gestaoVendas';

export interface CartoesResumoVendasProps {
  /** Totais do servidor; ausentes enquanto carregam ou se a consulta falhou. */
  resumo: ResumoNegociacoes | undefined;
  carregando: boolean;
}

interface CartaoProps {
  titulo: string;
  icone: string;
  numero: number | undefined;
  detalhe: string;
  carregando: boolean;
  /** Linha de apoio com o ponto colorido (ex.: valor em pipeline). */
  apoio?: string;
}

function Cartao({ titulo, icone, numero, detalhe, carregando, apoio }: CartaoProps) {
  return (
    <section className="flex flex-col gap-3 rounded-cartao bg-branco p-4 shadow-cartao">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-legenda font-semibold uppercase tracking-wide text-texto-suave">{titulo}</h2>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-steel-suave text-navy">
          <Icone nome={icone} tamanho={20} />
        </span>
      </div>
      {carregando && numero === undefined ? (
        <Esqueleto className="h-8 w-24" />
      ) : (
        <p className="flex flex-wrap items-baseline gap-2">
          <span className="text-titulo font-semibold text-navy tabular-nums">{numero === undefined ? VALOR_AUSENTE : formatarNumero(numero)}</span>
          <span className="text-corpo-denso text-texto-suave">{detalhe}</span>
        </p>
      )}
      {apoio && (
        <p className="flex items-center gap-1 text-legenda text-texto-suave">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-orange" />
          {apoio}
        </p>
      )}
    </section>
  );
}

/**
 * Cartões em linha do desenho 17 que têm dado no sistema: propostas em aberto (com o valor em pipeline), em transferência
 * e vendas no mês. Fora do desenho por não existirem no sistema: "Crédito aprovado" e a meta de vendas do mês.
 */
export function CartoesResumoVendas({ resumo, carregando }: CartoesResumoVendasProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Cartao
        titulo={GESTAO_VENDAS_CARTAO_PROPOSTAS}
        icone="assignment"
        numero={resumo?.propostasEmAberto}
        detalhe="negociações"
        carregando={carregando}
        apoio={resumo ? `${resumo.valorPropostasEmAbertoStr} ${GESTAO_VENDAS_CARTAO_PROPOSTAS_DETALHE}` : undefined}
      />
      <Cartao
        titulo={GESTAO_VENDAS_CARTAO_TRANSFERENCIA}
        icone="description"
        numero={resumo?.emTransferencia}
        detalhe={GESTAO_VENDAS_CARTAO_TRANSFERENCIA_DETALHE}
        carregando={carregando}
      />
      <Cartao
        titulo={GESTAO_VENDAS_CARTAO_MES}
        icone="trending_up"
        numero={resumo?.vendasNoMes}
        detalhe={GESTAO_VENDAS_CARTAO_MES_DETALHE}
        carregando={carregando}
      />
    </div>
  );
}
