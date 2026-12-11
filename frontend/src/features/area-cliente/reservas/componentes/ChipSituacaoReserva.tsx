import { Etiqueta, type TomEtiqueta } from '@/components/ui';
import { ROTULO_STATUS_RESERVA, type StatusReserva } from '@/types/enums';

export interface ChipSituacaoReservaProps {
  status: StatusReserva;
}

/**
 * Tom de cada situação da reserva, como no protótipo: ativa e confirmada em verde, cancelada em vermelho e concluída em
 * cinza (Locacoes.html usa o mesmo par para "Finalizada" e "Cancelada"). Sempre com o texto do rótulo.
 */
const TOM_RESERVA: Readonly<Record<StatusReserva, TomEtiqueta>> = {
  ATIVA: 'sucesso',
  CONFIRMADA: 'reservada',
  CANCELADA: 'perigo',
  CONCLUIDA: 'neutro',
};

/** Selo da situação da reserva (`.ch` do protótipo): bolinha e texto. Os rótulos vêm de types/enums. */
export function ChipSituacaoReserva({ status }: ChipSituacaoReservaProps) {
  return <Etiqueta rotulo={ROTULO_STATUS_RESERVA[status]} tom={TOM_RESERVA[status]} />;
}
