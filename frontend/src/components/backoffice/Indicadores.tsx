import type { ReactNode } from 'react';

export interface ItemIndicadorBackOffice {
  /** Identificador do item (chave do React). */
  chave: string;
  /** Rótulo acima do número, em texto secundário. */
  rotulo: string;
  /** Número ou texto que ocupa o lugar do número (em 28 px, largura 125%). Use `formatarNumero` / `formatarMoeda`. */
  valor: ReactNode;
  /** Texto de apoio abaixo do número. Opcional. */
  apoio?: ReactNode;
  /** Valor em vermelho de erro (ex.: em atraso). Cor nunca é o único sinal: o rótulo e o apoio dizem o que é. */
  destaque?: boolean;
}

export interface IndicadoresBackOfficeProps {
  itens: readonly ItemIndicadorBackOffice[];
  /** Nome acessível da faixa. Opcional. */
  rotulo?: string;
}

/**
 * Faixa de números do back office (`.fig` do protótipo): uma linha preta em cima, uma fina embaixo, e cada indicador
 * separado por uma linha vertical fina. Quebra em linhas no celular. Para que serve: os números de topo de uma página,
 * quando não couberem numa frase. Exemplo:
 * `<Indicadores itens={[{ chave: 'alugadas', rotulo: 'Locadas', valor: '137', apoio: '68,5% da frota' }]} />`.
 */
export function IndicadoresBackOffice({ itens, rotulo }: IndicadoresBackOfficeProps) {
  return (
    <dl aria-label={rotulo} className="flex flex-wrap border-b border-t border-linha border-t-preto">
      {itens.map((item) => (
        <div
          key={item.chave}
          className="min-w-0 flex-[1_1_220px] border-r border-linha py-[18px] pb-5 pr-6 mr-6 last:mr-0 last:border-r-0 last:pr-0"
        >
          <dt className="text-apoio-leitura text-texto-secundario">{item.rotulo}</dt>
          <dd
            className={`mt-1 whitespace-nowrap text-indicador-backoffice largura-125 font-semibold ${
              item.destaque ? 'text-erro' : 'text-preto'
            }`}
          >
            {item.valor}
          </dd>
          {item.apoio !== undefined && <dd className="mt-1 text-corpo-denso text-texto-secundario">{item.apoio}</dd>}
        </div>
      ))}
    </dl>
  );
}
