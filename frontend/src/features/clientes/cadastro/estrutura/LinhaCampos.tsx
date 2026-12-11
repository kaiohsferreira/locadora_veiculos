import type { ReactNode } from 'react';

/** Largura de um campo dentro da linha (`.fg` com flex do protótipo). Padrão: campo que divide a linha. */
export type TamanhoItemLinha = 'padrao' | 'medio' | 'estreito';

const CLASSES_ITEM: Readonly<Record<TamanhoItemLinha, string>> = {
  padrao: 'flex-[1_1_200px]',
  medio: 'flex-[0_1_180px]',
  estreito: 'flex-[0_1_120px]',
};

export interface LinhaCamposProps {
  children: ReactNode;
  className?: string;
}

/**
 * Linha de campos (`.fr` do protótipo): campos lado a lado que quebram para a linha de baixo em tela estreita.
 * Para que serve: agrupar campos curtos (CNH, categoria, validade; CEP e número). Cada campo vai dentro de um `ItemLinha`.
 * Exemplo: `<LinhaCampos><ItemLinha>…campo…</ItemLinha><ItemLinha tamanho="estreito">…campo…</ItemLinha></LinhaCampos>`
 */
export function LinhaCampos({ children, className = '' }: LinhaCamposProps) {
  return <div className={`flex flex-wrap gap-x-4 gap-y-5 ${className}`}>{children}</div>;
}

export interface ItemLinhaProps {
  children: ReactNode;
  /** Largura relativa do campo na linha. Padrão: `padrao`. */
  tamanho?: TamanhoItemLinha;
  className?: string;
}

/** Célula de `LinhaCampos`. Não muda o campo em si: só dá a largura e impede que ele estoure a linha. */
export function ItemLinha({ children, tamanho = 'padrao', className = '' }: ItemLinhaProps) {
  return <div className={`min-w-0 ${CLASSES_ITEM[tamanho]} ${className}`}>{children}</div>;
}
