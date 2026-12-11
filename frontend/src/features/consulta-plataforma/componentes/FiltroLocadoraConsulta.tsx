import { Select, type SelectProps } from '@/components/ui';
import type { ConsultaPlataforma } from '../hooks/useConsultaPlataforma';
import { montarFiltroLocadora } from '../montarFiltroLocadora';

export interface FiltroLocadoraConsultaProps {
  /** Estado do filtro, vindo de `useConsultaPlataforma`. */
  consulta: ConsultaPlataforma;
  /** Esconde o rótulo visível (fica só para leitores de tela). Padrão `true`. */
  ocultarRotulo?: boolean;
  /** Altura do select: `filtro` (44 px, padrão) ou `padrao` (48 px), para acompanhar os vizinhos da barra. */
  altura?: SelectProps['altura'];
}

/**
 * Filtro "Locadora" das telas padrão. Só aparece para a equipe da plataforma: para os demais não renderiza nada.
 * As regras (opções, marca de desativada, id fora da lista, erro) ficam em `montarFiltroLocadora`. O select sai em
 * 44 px (altura de filtro) por padrão; a barra da frota pede 48 px para ficar igual ao seletor de categoria ao lado.
 */
export function FiltroLocadoraConsulta({ consulta, ocultarRotulo = true, altura = 'filtro' }: FiltroLocadoraConsultaProps) {
  const filtro = montarFiltroLocadora(consulta);
  if (!filtro.visivel) return null;
  return (
    <Select
      altura={altura}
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
