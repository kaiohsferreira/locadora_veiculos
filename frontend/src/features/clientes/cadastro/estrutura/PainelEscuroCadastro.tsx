import type { ReactNode } from 'react';

export interface PainelEscuroCadastroProps {
  children: ReactNode;
  className?: string;
}

/**
 * Painel escuro (`.dkr` do protótipo): fundo preto, texto branco, canto de 12 px e 32 px de respiro.
 * Para que serve: destacar um bloco de apoio ou uma chamada dentro de uma tela de cadastro (ex.: trilho escuro na tela de
 * locadora). Os textos internos devem usar as cores claras (`text-branco`, `text-sobre-preto`), porque o fundo é preto.
 * Exemplo: `<PainelEscuroCadastro><p className="text-branco">Cadastro verificado</p></PainelEscuroCadastro>`
 */
export function PainelEscuroCadastro({ children, className = '' }: PainelEscuroCadastroProps) {
  return (
    <div className={`rounded-painel bg-preto p-8 text-branco ${className}`}>{children}</div>
  );
}
