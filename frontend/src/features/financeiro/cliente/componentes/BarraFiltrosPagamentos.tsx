import { useRef, type KeyboardEvent } from 'react';
import { Icone, type OpcaoSelect } from '@/components/ui';
import {
  ID_ABA_PAGAMENTOS_PAGOS,
  ID_ABA_PAGAMENTOS_PENDENTES,
  ID_ABA_PAGAMENTOS_TODOS,
  ID_PAINEL_PAGAMENTOS,
} from '@/features/financeiro/cliente/regrasPagamentosCliente';
import {
  MENSAGEM_PAGAMENTOS_ABA_TODOS,
  MENSAGEM_PAGAMENTOS_NAVEGACAO_ABAS,
  MENSAGEM_PAGAMENTOS_PERIODO_ROTULO,
  mensagemAbaPagos,
  mensagemAbaPendentes,
} from '@/lib/mensagens';
import type { AbaPagamentosCliente, PeriodoPagamentosCliente } from '@/types/pagamentos';

export interface BarraFiltrosPagamentosProps {
  aba: AbaPagamentosCliente;
  aoMudarAba: (aba: AbaPagamentosCliente) => void;
  periodo: PeriodoPagamentosCliente;
  aoMudarPeriodo: (periodo: PeriodoPagamentosCliente) => void;
  opcoesPeriodo: readonly OpcaoSelect[];
  /** Contagens das abas; nulo enquanto o resumo não chega (a aba sai sem número). */
  quantidadePendentes: number | null;
  quantidadePagos: number | null;
}

interface AbaPagamentos {
  aba: AbaPagamentosCliente;
  rotulo: string;
  id: string;
}

/** Abas Todos, Pendentes (n) e Pagos (n), na ordem do protótipo. */
function montarAbas(quantidadePendentes: number | null, quantidadePagos: number | null): readonly AbaPagamentos[] {
  return [
    { aba: 'TODOS', rotulo: MENSAGEM_PAGAMENTOS_ABA_TODOS, id: ID_ABA_PAGAMENTOS_TODOS },
    { aba: 'PENDENTES', rotulo: mensagemAbaPendentes(quantidadePendentes), id: ID_ABA_PAGAMENTOS_PENDENTES },
    { aba: 'PAGOS', rotulo: mensagemAbaPagos(quantidadePagos), id: ID_ABA_PAGAMENTOS_PAGOS },
  ];
}

/**
 * Barra do protótipo: abas de texto com sublinhado preto de 3 px na ativa, à esquerda, e o seletor de período à direita,
 * com o rótulo visível. Setas, Home e End trocam de aba pelo teclado (padrão de tablist).
 */
export function BarraFiltrosPagamentos({
  aba,
  aoMudarAba,
  periodo,
  aoMudarPeriodo,
  opcoesPeriodo,
  quantidadePendentes,
  quantidadePagos,
}: BarraFiltrosPagamentosProps) {
  const abas = montarAbas(quantidadePendentes, quantidadePagos);
  const refsAbas = useRef<Array<HTMLButtonElement | null>>([]);

  function aoTeclar(evento: KeyboardEvent<HTMLButtonElement>, indice: number) {
    let proximo: number | null = null;
    if (evento.key === 'ArrowRight') proximo = (indice + 1) % abas.length;
    else if (evento.key === 'ArrowLeft') proximo = (indice - 1 + abas.length) % abas.length;
    else if (evento.key === 'Home') proximo = 0;
    else if (evento.key === 'End') proximo = abas.length - 1;
    if (proximo === null) return;
    evento.preventDefault();
    aoMudarAba(abas[proximo].aba);
    refsAbas.current[proximo]?.focus();
  }

  return (
    <div className="flex flex-col gap-4 border-b border-linha lg:flex-row lg:items-center lg:justify-between">
      <div role="tablist" aria-label={MENSAGEM_PAGAMENTOS_NAVEGACAO_ABAS} className="flex flex-wrap gap-x-7">
        {abas.map((item, indice) => {
          const ativa = item.aba === aba;
          return (
            <button
              key={item.aba}
              ref={(elemento) => {
                refsAbas.current[indice] = elemento;
              }}
              id={item.id}
              type="button"
              role="tab"
              aria-selected={ativa}
              aria-controls={ID_PAINEL_PAGAMENTOS}
              tabIndex={ativa ? 0 : -1}
              onClick={() => aoMudarAba(item.aba)}
              onKeyDown={(evento) => aoTeclar(evento, indice)}
              className={`-mb-px inline-flex min-h-12 items-center border-b-[3px] font-semibold transition-colors motion-reduce:transition-none ${
                ativa ? 'border-preto text-preto' : 'border-transparent text-texto-secundario hover:text-preto'
              }`}
            >
              {item.rotulo}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 pb-2 lg:pb-0">
        <label htmlFor="pagamentos-periodo" className="text-corpo-denso text-texto-secundario">
          {MENSAGEM_PAGAMENTOS_PERIODO_ROTULO}
        </label>
        <div className="relative">
          <select
            id="pagamentos-periodo"
            value={periodo}
            onChange={(evento) => aoMudarPeriodo(evento.target.value as PeriodoPagamentosCliente)}
            className="h-11 w-full cursor-pointer appearance-none rounded-controle border-[1.5px] border-borda-campo bg-branco pl-3 pr-9 text-corpo-denso text-preto hover:border-preto lg:w-auto"
          >
            {opcoesPeriodo.map((opcao) => (
              <option key={opcao.valor} value={opcao.valor}>
                {opcao.rotulo}
              </option>
            ))}
          </select>
          <Icone
            nome="expand_more"
            tamanho={18}
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-preto"
          />
        </div>
      </div>
    </div>
  );
}
