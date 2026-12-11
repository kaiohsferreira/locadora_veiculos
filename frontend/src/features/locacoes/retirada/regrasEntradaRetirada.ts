import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import {
  STATUS_CADASTRO_CLIENTE,
  STATUS_DOCUMENTACAO_VENDA,
  STATUS_LOCACAO,
  STATUS_PAGAMENTO,
  STATUS_RESERVA,
  STATUS_VEICULO,
  type StatusEtiqueta,
} from '@/types/enums';
import type { ItemPainelOperacional } from '@/types/painelOperacional';

/** Para onde a linha leva: a retirada da reserva (tela 16) ou a vistoria da locação já aberta. */
export interface AcaoLinhaEntrada { tipo: 'retirada' | 'vistoria'; id: number }

/**
 * Ação de cada linha da lista de hoje. Origem RESERVA com idReserva leva à retirada; origem LOCACAO com idLocacao leva à
 * vistoria. Item sem o id da própria origem não tem ação.
 */
export function acaoDaLinha(item: ItemPainelOperacional): AcaoLinhaEntrada | null {
  if (item.origem === 'RESERVA' && item.idReserva !== null) return { tipo: 'retirada', id: item.idReserva };
  if (item.origem === 'LOCACAO' && item.idLocacao !== null) return { tipo: 'vistoria', id: item.idLocacao };
  return null;
}

/**
 * Texto da coluna Reserva: o codigoReserva como veio do servidor (sem montar nada no front). Só o item de locação sem código
 * (locação gravada sem reserva de origem) mostra o número da locação.
 */
export function textoColunaReserva(item: ItemPainelOperacional): string {
  if (item.codigoReserva !== null) return item.codigoReserva;
  return item.idLocacao !== null ? M.locacaoNumero(item.idLocacao) : '';
}

/** Status de cliente, veículo, reserva, locação, venda e pagamento viram etiqueta com a cor do status (os de sinistro não). O resto aparece como texto neutro. */
const STATUS_COM_ETIQUETA: ReadonlySet<string> = new Set<string>([
  ...STATUS_CADASTRO_CLIENTE,
  ...STATUS_VEICULO,
  ...STATUS_RESERVA,
  ...STATUS_LOCACAO,
  ...STATUS_DOCUMENTACAO_VENDA,
  ...STATUS_PAGAMENTO,
]);

export function ehStatusConhecido(status: string): status is StatusEtiqueta {
  return STATUS_COM_ETIQUETA.has(status);
}
