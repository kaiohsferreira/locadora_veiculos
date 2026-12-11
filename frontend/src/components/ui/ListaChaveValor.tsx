import type { ReactNode } from 'react';

export interface ItemChaveValor {
  /** Identificador do item (chave do React). */
  chave: string;
  /** Rótulo à esquerda, em cinza. */
  rotulo: string;
  /** Valor à direita, em peso 600. Use os formatadores de `@/lib/formatters`. */
  valor: ReactNode;
  /** Linha de total: linha preta em cima, valor grande (26 px, largura 125%). Só um item deve ser total. */
  total?: boolean;
}

export interface ListaChaveValorProps {
  itens: readonly ItemChaveValor[];
  className?: string;
}

/**
 * Lista de chave e valor (`.kv` do protótipo): rótulo cinza à esquerda, valor em negrito à direita, linhas finas entre
 * elas e uma linha de total com a linha preta. Para que serve: resumos de locação, proposta, cobrança e detalhe de veículo.
 * Exemplo: `<ListaChaveValor itens={[{ chave: 'diaria', rotulo: 'Diária', valor: formatarMoeda(224.9) }, { chave: 'total', rotulo: 'Total previsto', valor: formatarMoeda(899.6), total: true }]} />`.
 */
export function ListaChaveValor({ itens, className = '' }: ListaChaveValorProps) {
  return (
    <dl className={`flex flex-col text-apoio-leitura ${className}`}>
      {itens.map((item) =>
        item.total ? (
          <div key={item.chave} className="flex items-baseline justify-between gap-4 border-t border-preto pt-4">
            <dt className="font-semibold text-preto">{item.rotulo}</dt>
            <dd className="whitespace-nowrap text-right text-valor-total font-semibold largura-125 text-preto">{item.valor}</dd>
          </div>
        ) : (
          <div key={item.chave} className="flex items-center justify-between gap-4 border-t border-linha py-3">
            <dt className="text-texto-secundario">{item.rotulo}</dt>
            <dd className="text-right font-semibold text-preto">{item.valor}</dd>
          </div>
        ),
      )}
    </dl>
  );
}
