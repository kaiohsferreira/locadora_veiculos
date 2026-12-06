import { CelulaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/CelulaLocadoraConsulta';
import { montarLocadoraDaLinha } from '@/features/consulta-plataforma/montarLocadoraDaLinha';
import type { LocadoraCruaDaLinha, OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';

export interface CelulaLocadoraFrotaProps {
  /** Id e nome da locadora que a linha traz do servidor. */
  crua: LocadoraCruaDaLinha;
  /** Opções carregadas do filtro (cidade, UF e a marca de desativada). `undefined` enquanto carregam ou com erro. */
  opcoes: readonly OpcaoLocadoraConsulta[] | undefined;
}

/**
 * Célula "Locadora" das tabelas da frota (telas 11 e 12), só para a equipe da plataforma: a tabela só a monta quando a
 * coluna está ligada. Mesma célula das telas padrão (nome, cidade/UF e "(desativada)"). Sem locadora, fica vazia.
 */
export function CelulaLocadoraFrota({ crua, opcoes }: CelulaLocadoraFrotaProps) {
  const locadora = montarLocadoraDaLinha(crua, opcoes);
  return <td className="px-4 py-3.5 align-middle">{locadora !== null && <CelulaLocadoraConsulta {...locadora} />}</td>;
}
