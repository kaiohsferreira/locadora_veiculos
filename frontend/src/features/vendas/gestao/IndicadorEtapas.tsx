import { Icone } from '@/components/ui';
import { APOIO_ETAPA, ROTULO_ETAPA } from '@/lib/mensagensGestaoVendas';
import type { EtapaNegociacao } from '@/types/gestaoVendas';
import { ETAPAS, ICONE_PASSO, situacaoPasso, type SituacaoPasso } from './regrasGestaoVendas';

export interface IndicadorEtapasProps {
  etapa: EtapaNegociacao;
}

/** Círculo de um passo: concluído (navy com check), atual (laranja com o ícone da etapa), concluído final ou pendente (ponto). */
function Passo({ indice, situacao }: { indice: number; situacao: SituacaoPasso }) {
  if (situacao === 'pendente') {
    return <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-steel-alto" />;
  }
  if (situacao === 'feito') {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-navy-profundo text-branco">
        <Icone nome="check" tamanho={13} />
      </span>
    );
  }
  const corAtual = situacao === 'concluido' ? 'bg-navy-profundo' : 'animate-pulse bg-orange-acao';
  return (
    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-branco ${corAtual}`}>
      <Icone nome={ICONE_PASSO[ETAPAS[indice]]} tamanho={13} />
    </span>
  );
}

/**
 * Indicador de 4 passos do desenho 17, no lugar da etiqueta da etapa. São as quatro etapas do sistema; o rótulo da etapa
 * atual aparece ao lado do passo dela, como no desenho. Os passos são decorativos: o rótulo carrega o texto. Embaixo,
 * a frase de apoio da etapa (N1), fixa por estágio.
 */
export function IndicadorEtapas({ etapa }: IndicadorEtapasProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        {ETAPAS.map((passo, indice) => {
          const situacao = situacaoPasso(etapa, indice);
          const atual = situacao === 'atual' || situacao === 'concluido';
          const passoFeito = situacao === 'feito' || situacao === 'concluido';
          return (
            <span key={passo} className="flex items-center gap-1">
              <Passo indice={indice} situacao={situacao} />
              {atual && (
                <span className={`whitespace-nowrap text-micro font-semibold ${situacao === 'concluido' ? 'text-navy-profundo' : 'text-orange-acao'}`}>
                  {ROTULO_ETAPA[passo]}
                </span>
              )}
              {indice < ETAPAS.length - 1 && <span className={`h-0.5 w-4 shrink-0 ${passoFeito ? 'bg-navy-profundo' : 'bg-steel-alto'}`} />}
            </span>
          );
        })}
      </div>
      <span className="text-micro text-texto-apoio">{APOIO_ETAPA[etapa]}</span>
    </div>
  );
}
