import { Select, type SelectProps } from '@/components/ui';
import type { ConsultaPlataforma } from '../hooks/useConsultaPlataforma';
import { montarFiltroLocadora } from '../montarFiltroLocadora';

export interface FiltroLocadoraConsultaProps {
  /** Estado do filtro, vindo de `useConsultaPlataforma`. */
  consulta: ConsultaPlataforma;
  /** Visual do select. Padrão `frota`, o da barra de filtros da Frota. Cada tela pode ajustar à própria barra. */
  variante?: SelectProps['variante'];
  /** Esconde o rótulo visível (fica só para leitores de tela). Padrão `true`, como na barra da Frota. */
  ocultarRotulo?: boolean;
}

/**
 * Filtro "Locadora" das telas padrão. Só aparece para a equipe da plataforma: para os demais não renderiza nada.
 * As regras (opções, marca de desativada, id fora da lista, erro) ficam em `montarFiltroLocadora`.
 */
export function FiltroLocadoraConsulta({ consulta, variante = 'frota', ocultarRotulo = true }: FiltroLocadoraConsultaProps) {
  const filtro = montarFiltroLocadora(consulta);
  if (!filtro.visivel) return null;
  return (
    <Select
      variante={variante}
      // `padrao` (usado pelo back office novo) sai em 44 px, o alvo mínimo; `frota` mantém a altura da barra da Frota.
      altura={variante === 'padrao' ? 'filtro' : undefined}
      rotulo={filtro.rotulo}
      ocultarRotulo={ocultarRotulo}
      opcaoVazia={filtro.opcaoTodas}
      opcoes={filtro.opcoes}
      value={filtro.valor}
      onChange={(evento) => filtro.aoMudar(evento.target.value)}
      erro={filtro.erro}
    />
  );
}
