import type { GravidadeAvaria } from '@/types/enums';

/** Aparência do selo de gravidade: cores por token e nome do ícone (Material Symbols). */
export interface EstiloSeloGravidade {
  /** Classes de fundo e texto, só com tokens do tailwind.config.js. */
  cores: string;
  /** Ícone do selo. Grave usa "error", aprovado pelo Kaio em 26/11/2026. */
  icone: string;
}

/**
 * Selo único de gravidade das telas 06 (devolução) e 19 (vistoria). No redesign, a gravidade usa as três situações de
 * atenção do DESIGN.md: Leve = neutra, Média = pendente (atenção), Grave = atraso. Mudança de cor: a confirmar com o Kaio
 * (antes eram os tokens avaria.* e manutencao.alerta-*). O ícone não muda.
 */
const ESTILO_POR_GRAVIDADE: Readonly<Record<GravidadeAvaria, EstiloSeloGravidade>> = {
  LEVE: { cores: 'bg-situacao-neutra-fundo text-situacao-neutra-texto', icone: 'info' },
  MEDIA: { cores: 'bg-situacao-pendente-fundo text-situacao-pendente-texto', icone: 'report_problem' },
  GRAVE: { cores: 'bg-situacao-atraso-fundo text-situacao-atraso-texto', icone: 'error' },
};

/** Devolve as classes e o ícone do selo para a gravidade informada. */
export function estiloSeloGravidade(gravidade: GravidadeAvaria): EstiloSeloGravidade {
  return ESTILO_POR_GRAVIDADE[gravidade];
}
