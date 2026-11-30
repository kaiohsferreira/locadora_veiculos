import { Esqueleto, Icone } from '@/components/ui';
import { formatarNumero, VALOR_AUSENTE } from '@/lib/formatters';
import {
  GESTAO_VENDAS_CARTAO_MES,
  GESTAO_VENDAS_CARTAO_MES_DETALHE,
  GESTAO_VENDAS_CARTAO_PROPOSTAS,
  GESTAO_VENDAS_CARTAO_PROPOSTAS_DETALHE,
  GESTAO_VENDAS_CARTAO_TRANSFERENCIA,
  GESTAO_VENDAS_CARTAO_TRANSFERENCIA_APOIO,
  GESTAO_VENDAS_CARTAO_TRANSFERENCIA_DETALHE,
  GESTAO_VENDAS_CARTAO_UNIDADE,
  GESTAO_VENDAS_ERRO_RESUMO,
} from '@/lib/mensagensGestaoVendas';
import type { ResumoNegociacoes } from '@/types/gestaoVendas';

export interface CartoesResumoVendasProps {
  /** Totais do servidor; ausentes enquanto carregam ou se a consulta falhou. */
  resumo: ResumoNegociacoes | undefined;
  carregando: boolean;
  /** A consulta falhou e não há totais para mostrar: o cartão mostra o aviso de erro, não só um traço. */
  erro: boolean;
}

interface CartaoProps {
  titulo: string;
  icone: string;
  /** Classes do quadrado do ícone (tokens do desenho). */
  classesIcone: string;
  /** Classes do círculo decorativo do canto (tokens do desenho); sem elas, o cartão não tem círculo. */
  classesCirculo?: string;
  numero: number | undefined;
  detalhe: string;
  carregando: boolean;
  erro: boolean;
  /** Linha de apoio com o ponto colorido (ex.: valor em pipeline). */
  apoio?: string;
  /** Só um cartão anuncia o erro (role="alert"): os três mostram o mesmo texto, e três anúncios seriam ruído para o leitor. */
  anunciaErro?: boolean;
}

function Cartao({ titulo, icone, classesIcone, classesCirculo, numero, detalhe, carregando, erro, apoio, anunciaErro = false }: CartaoProps) {
  return (
    <section className="relative flex flex-col justify-between gap-3 overflow-hidden rounded-cartao bg-branco p-4 shadow-cartao">
      {classesCirculo && <div aria-hidden="true" className={`pointer-events-none absolute -bottom-4 -right-4 h-24 w-24 rounded-full ${classesCirculo}`} />}
      <div className="relative flex items-center justify-between gap-2">
        <h2 className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">{titulo}</h2>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${classesIcone}`}>
          <Icone nome={icone} tamanho={20} />
        </span>
      </div>
      <div className="relative flex flex-col gap-1">
        {carregando && numero === undefined && !erro ? (
          <Esqueleto className="h-9 w-24" />
        ) : erro && numero === undefined ? (
          <p role={anunciaErro ? 'alert' : undefined} className="flex items-center gap-1 text-legenda font-medium text-status-perigo">
            <Icone nome="error" tamanho={14} />
            {GESTAO_VENDAS_ERRO_RESUMO}
          </p>
        ) : (
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="text-titulo-hero font-bold tabular-nums text-texto-desenho">{numero === undefined ? VALOR_AUSENTE : formatarNumero(numero)}</span>
            <span className="text-legenda font-semibold text-texto-apoio">{detalhe}</span>
          </p>
        )}
        {apoio && (
          <p className="flex items-center gap-1 text-apoio tabular-nums text-texto-apoio">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-orange-acao" />
            {apoio}
          </p>
        )}
      </div>
    </section>
  );
}

/**
 * Cartões do desenho 17 que têm dado no sistema: propostas em aberto (com o valor em pipeline), em transferência (com a
 * linha de apoio da vistoria, N4, só quando o número existe) e vendas no mês. Fora por decisão (M5): o cartão "Crédito
 * aprovado" (não tem dado) e a meta de vendas do mês.
 */
export function CartoesResumoVendas({ resumo, carregando, erro }: CartoesResumoVendasProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Cartao
        titulo={GESTAO_VENDAS_CARTAO_PROPOSTAS}
        icone="pending_actions"
        classesIcone="bg-steel-suave text-navy-profundo"
        classesCirculo="bg-steel-alto/40"
        numero={resumo?.propostasEmAberto}
        detalhe={GESTAO_VENDAS_CARTAO_UNIDADE}
        carregando={carregando}
        erro={erro}
        anunciaErro
        apoio={resumo ? `${resumo.valorPropostasEmAbertoStr} ${GESTAO_VENDAS_CARTAO_PROPOSTAS_DETALHE}` : undefined}
      />
      <Cartao
        titulo={GESTAO_VENDAS_CARTAO_TRANSFERENCIA}
        icone="fact_check"
        classesIcone="bg-steel-suave text-navy"
        classesCirculo="bg-manutencao-concluida-fundo/30"
        numero={resumo?.emTransferencia}
        detalhe={GESTAO_VENDAS_CARTAO_TRANSFERENCIA_DETALHE}
        carregando={carregando}
        erro={erro}
        apoio={resumo?.emTransferencia !== undefined ? GESTAO_VENDAS_CARTAO_TRANSFERENCIA_APOIO : undefined}
      />
      <Cartao
        titulo={GESTAO_VENDAS_CARTAO_MES}
        icone="trending_up"
        classesIcone="bg-navy text-branco"
        numero={resumo?.vendasNoMes}
        detalhe={GESTAO_VENDAS_CARTAO_MES_DETALHE}
        carregando={carregando}
        erro={erro}
      />
    </div>
  );
}
