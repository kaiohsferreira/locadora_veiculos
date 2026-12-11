import { Etiqueta } from '@/components/ui';
import { descreverVencimento } from '@/features/seguros/regras/vencimento';
import type { Apolice } from '@/types/seguros';

export interface EtiquetaVencimentoProps {
  apolice: Pick<Apolice, 'diasParaVencer' | 'venceEm60Dias'>;
}

/**
 * Status da apólice (protótipo BoSeguros): selo com bolinha e texto ("Vencendo", "Vigente", "Vence hoje", "Vencida há 5
 * dias"), nunca só cor (RF-41).
 */
export function EtiquetaVencimento({ apolice }: EtiquetaVencimentoProps) {
  const descricao = descreverVencimento(apolice);
  return <Etiqueta rotulo={descricao.texto} tom={descricao.tom} />;
}
