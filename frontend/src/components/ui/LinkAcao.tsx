import { forwardRef } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

export interface LinkAcaoProps extends LinkProps {
  /** `claro` (padrão, texto preto) ou `sobrePreto` (texto branco, para faixa preta). */
  tema?: 'claro' | 'sobrePreto';
}

const CLASSES_TEMA = {
  claro: 'text-preto hover:text-texto-secundario',
  sobrePreto: 'text-branco hover:text-sobre-preto-secundario focus-visible:outline-acento-foco-sobre-preto',
} as const;

/**
 * Link de ação (`.lk` do protótipo): texto sublinhado, peso 600, alvo de 44 px de altura. Para que serve: levar a outra tela
 * a partir de uma frase, como "Ver modelos" ou "Custos e resultado". Para uma ação com cara de botão, use `BotaoLink`.
 * Exemplo: `<LinkAcao to="/back-office/frota">Ver frota</LinkAcao>`.
 */
export const LinkAcao = forwardRef<HTMLAnchorElement, LinkAcaoProps>(function LinkAcao(
  { tema = 'claro', className = '', children, ...props },
  ref,
) {
  return (
    <Link
      ref={ref}
      className={`inline-flex min-h-11 items-center gap-1.5 font-semibold text-apoio-leitura underline underline-offset-[3px] transition-colors motion-reduce:transition-none ${CLASSES_TEMA[tema]} ${className}`}
      {...props}
    >
      {children}
    </Link>
  );
});
