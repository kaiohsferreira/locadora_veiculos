import type { ReactNode } from 'react';

/** Tipo de linha do livro: linha comum, cabeçalho de grupo, subitem recuado ou total. */
export type TipoLinhaLivro = 'linha' | 'cabecalho' | 'subitem' | 'total';

export interface LinhaLivro {
  /** Identificador da linha (chave do React). */
  chave: string;
  /** Tipo da linha. Padrão: linha. */
  tipo?: TipoLinhaLivro;
  /** Nome da linha, à esquerda. */
  rotulo: ReactNode;
  /** Valor à direita, em peso 600 sem quebra de linha. Sem valor, a linha é só o rótulo. */
  valor?: ReactNode;
}

export interface LivroBackOfficeProps {
  linhas: readonly LinhaLivro[];
  /** Nome acessível da lista. Opcional. */
  rotulo?: string;
}

/** Classes da linha por tipo (`.lg` do protótipo): linha fina entre as linhas, cabeçalho com linha preta, total com linha dupla. */
const CLASSE_LINHA: Readonly<Record<TipoLinhaLivro, string>> = {
  linha: 'border-t border-linha py-3 text-preto',
  cabecalho: 'border-t border-preto py-3 text-destaque-linha font-bold text-preto',
  subitem: 'border-t border-linha py-3 pl-5 text-texto-apoio-escuro',
  total: 'border-t-2 border-preto pt-4 pb-0 font-bold text-preto',
};

/**
 * Livro de linhas rótulo e valor do back office (`.lg` do protótipo): cabeçalho de grupo, subitem recuado e total em
 * destaque. Para que serve: resumos financeiros e de custo que têm grupos (diferente da `ListaChaveValor`, que é plana).
 * Exemplo: `<LivroBackOffice linhas={[{ chave: 'a', tipo: 'cabecalho', rotulo: 'Receitas' }, { chave: 'b', rotulo: 'Diárias', valor: 'R$ 1.200,00' }]} />`.
 */
export function LivroBackOffice({ linhas, rotulo }: LivroBackOfficeProps) {
  return (
    <dl aria-label={rotulo} className="flex flex-col">
      {linhas.map((linha) => {
        const tipo = linha.tipo ?? 'linha';
        const total = tipo === 'total';
        return (
          <div
            key={linha.chave}
            className={`flex items-baseline justify-between gap-4 ${CLASSE_LINHA[tipo]}`}
          >
            <dt className={total ? 'font-bold' : undefined}>{linha.rotulo}</dt>
            {linha.valor !== undefined && (
              <dd className={`whitespace-nowrap text-right font-semibold ${total ? 'text-valor-total largura-125' : ''}`}>
                {linha.valor}
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}
