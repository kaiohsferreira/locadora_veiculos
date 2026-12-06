import { MENSAGEM_CONSULTA_ROTULO_LOCADORA } from '@/lib/mensagens';
import type { LocadoraCruaDaLinha, OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import { montarLocadoraDaLinha } from '../montarLocadoraDaLinha';
import { CelulaLocadoraConsulta } from './CelulaLocadoraConsulta';

export interface LinhaLocadoraConsultaProps {
  /** Id e nome da locadora que o item traz do servidor. */
  crua: LocadoraCruaDaLinha;
  /** Opções carregadas (`undefined` enquanto carregam ou com erro). */
  opcoes: readonly OpcaoLocadoraConsulta[] | undefined;
}

/**
 * Linha "Locadora" dentro de um cartão (reservas: retirada e devolução do dia; alertas da manutenção). Mesmo rótulo e
 * mesma célula da coluna da tabela, no visual de rótulo e valor dos cartões. Sem locadora nenhuma, não aparece.
 */
export function LinhaLocadoraConsulta({ crua, opcoes }: LinhaLocadoraConsultaProps) {
  const locadora = montarLocadoraDaLinha(crua, opcoes);
  if (locadora === null) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">{MENSAGEM_CONSULTA_ROTULO_LOCADORA}</span>
      <CelulaLocadoraConsulta {...locadora} />
    </div>
  );
}
