import { Etapas, type EtapaFluxo } from '@/components/ui';
import { MENSAGENS_ETAPAS_RESERVA as texto } from '@/lib/mensagensEtapasReserva';

/** Índice da etapa atual: 1 é o checkout e 2 é a confirmação (a primeira, a do veículo, fica concluída). */
export type IndiceEtapaReserva = 1 | 2;

export interface EtapasReservaProps {
  /** Etapa em que a pessoa está: 1 (checkout) ou 2 (confirmação). */
  atual: IndiceEtapaReserva;
  className?: string;
}

const ETAPAS: readonly EtapaFluxo[] = [
  { chave: 'detalhes', rotulo: texto.detalhesVeiculo },
  { chave: 'checkout', rotulo: texto.checkout },
  { chave: 'confirmacao', rotulo: texto.confirmacao },
];

/**
 * Etapas da reserva (`.st` do protótipo): "Detalhes do veículo", "Checkout da reserva" e "Confirmação da reserva". Para
 * que serve: mostrar em que passo da reserva a pessoa está. As etapas anteriores ficam concluídas, em verde.
 * Exemplo: `<EtapasReserva atual={1} />`.
 */
export function EtapasReserva({ atual, className }: EtapasReservaProps) {
  return (
    <Etapas
      etapas={ETAPAS}
      atual={atual}
      rotuloLista={texto.rotuloLista}
      descricoes={texto.descricoes}
      className={className}
    />
  );
}
