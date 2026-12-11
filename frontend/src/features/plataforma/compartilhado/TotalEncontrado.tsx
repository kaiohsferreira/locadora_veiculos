import { mensagemComprasRodapeItens } from '@/lib/mensagens';

/** Item contado: reserva, locação, venda ou proposta (o mesmo tipo que a mensagem aceita). */
export type ItemEncontrado = Parameters<typeof mensagemComprasRodapeItens>[0];

export interface TotalEncontradoProps {
  item: ItemEncontrado;
  total: number;
}

/** Total da lista: "1 reserva", "2 reservas" (e o mesmo para locações, vendas e propostas). Usa `<output>`. */
export function TotalEncontrado({ item, total }: TotalEncontradoProps) {
  return <output className="text-corpo-denso text-texto-secundario">{mensagemComprasRodapeItens(item, total)}</output>;
}
