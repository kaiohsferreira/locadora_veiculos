import type { TomEtiqueta } from '@/components/ui';
import type { StatusSinistro } from '@/types/enums';

/**
 * Tom do selo de cada status de sinistro nas listas e no detalhe (protótipos BoSeguros e BoSinistro). Aberto é vermelho;
 * negado e encerrado são cinza, como no desenho. O texto do selo é sempre o rótulo do status.
 */
export const TOM_STATUS_SINISTRO: Readonly<Record<StatusSinistro, TomEtiqueta>> = {
  ABERTO: 'perigo',
  EM_ANALISE: 'pendente',
  APROVADO: 'sucesso',
  NEGADO: 'neutro',
  ENCERRADO: 'neutro',
};
