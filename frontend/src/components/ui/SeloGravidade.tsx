import { MENSAGENS_DEVOLUCAO } from '@/lib/mensagensDevolucao';
import type { GravidadeAvaria } from '@/types/enums';
import { estiloSeloGravidade } from './estiloSeloGravidade';
import { Icone } from './Icone';

export interface SeloGravidadeProps {
  /** Gravidade da avaria: Leve, Média ou Grave. */
  gravidade: GravidadeAvaria;
  className?: string;
}

/**
 * Selo de gravidade único das telas 06 e 19 (pílula com ícone). Para que serve: mostrar a gravidade de uma avaria.
 * Ícone decorativo e o nome da gravidade como texto (nunca só cor). Os nomes vêm de MENSAGENS_DEVOLUCAO.gravidades.
 * Classe do protótipo: `.ch` (selo de situação), com as cores de atenção do redesign.
 */
export function SeloGravidade({ gravidade, className = '' }: SeloGravidadeProps) {
  const estilo = estiloSeloGravidade(gravidade);
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-pilula px-3 py-1 text-corpo-denso font-semibold ${estilo.cores} ${className}`}
    >
      <Icone nome={estilo.icone} tamanho={16} />
      {MENSAGENS_DEVOLUCAO.gravidades[gravidade]}
    </span>
  );
}
