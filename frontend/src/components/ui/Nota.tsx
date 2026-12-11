import type { ReactNode } from 'react';
import { Icone } from './Icone';

export interface NotaProps {
  /** Texto da nota (em 15 px). Pode conter links e negrito. */
  children: ReactNode;
  /** Ícone Material Symbols à esquerda. Padrão: "info". */
  icone?: string;
  className?: string;
}

/**
 * Nota de aviso fixa na tela (`.note` do protótipo): fundo cinza claro, canto de 8 px, ícone de informação e texto de 15 px.
 * Para que serve: dar uma instrução ou um aviso que fica na página, sem ser uma mensagem temporária (para isso use
 * `useAviso`). Exemplo: `<Nota>Certifique-se de conferir os documentos antes de liberar o termo.</Nota>`.
 */
export function Nota({ children, icone = 'info', className = '' }: NotaProps) {
  return (
    <div className={`flex items-start gap-3 rounded-bloco bg-cinza-medio p-4 text-apoio-leitura text-texto-apoio-escuro ${className}`}>
      <Icone nome={icone} tamanho={18} className="mt-0.5 text-preto" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
