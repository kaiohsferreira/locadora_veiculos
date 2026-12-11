import { Etiqueta } from '@/components/ui';
import {
  MENSAGEM_FROTA_ETIQUETA_DISPONIVEL,
  MENSAGEM_FROTA_ETIQUETA_LOCADO,
  MENSAGEM_FROTA_ETIQUETA_MANUTENCAO,
  MENSAGEM_FROTA_ETIQUETA_RESERVADO,
} from '@/lib/mensagens';
import { ROTULO_STATUS_VEICULO, type StatusVeiculo } from '@/types/enums';

/**
 * Tom da etiqueta de situação (`Etiqueta` do projeto). Disponível em verde, reservado em azul, oficina em amarelo, locado e
 * baixado/vendido em neutro. O rótulo sai dos textos da frota, para a tela e o protótipo dizerem o mesmo.
 */
const TOM_SITUACAO = {
  DISPONIVEL: 'sucesso',
  RESERVADO: 'reservada',
  LOCADO: 'neutro',
  MANUTENCAO: 'pendente',
  VENDIDO: 'neutro',
  BAIXADO: 'neutro',
} as const satisfies Readonly<Record<StatusVeiculo, 'sucesso' | 'reservada' | 'neutro' | 'pendente'>>;

const ROTULO_SITUACAO: Readonly<Record<StatusVeiculo, string>> = {
  DISPONIVEL: MENSAGEM_FROTA_ETIQUETA_DISPONIVEL,
  RESERVADO: MENSAGEM_FROTA_ETIQUETA_RESERVADO,
  LOCADO: MENSAGEM_FROTA_ETIQUETA_LOCADO,
  MANUTENCAO: MENSAGEM_FROTA_ETIQUETA_MANUTENCAO,
  VENDIDO: ROTULO_STATUS_VEICULO.VENDIDO,
  BAIXADO: ROTULO_STATUS_VEICULO.BAIXADO,
};

export interface EtiquetaStatusFrotaProps {
  status: StatusVeiculo;
}

/** Situação operacional do veículo: sempre com texto; a cor só reforça. */
export function EtiquetaStatusFrota({ status }: EtiquetaStatusFrotaProps) {
  return <Etiqueta rotulo={ROTULO_SITUACAO[status]} tom={TOM_SITUACAO[status]} />;
}
