import { Link, type LinkProps } from 'react-router-dom';
import { Icone } from '@/components/ui';

/** Classes do link de texto sobre a garagem: branco, peso 600, sublinhado com 3 px de recuo (protótipo `a`). */
const CLASSES_LINK =
  'inline-flex min-h-11 items-center gap-1.5 rounded-miudo font-semibold text-branco underline underline-offset-[3px] transition-colors hover:text-sobre-preto-secundario motion-reduce:transition-none';

export interface LinkGaragemProps extends LinkProps {
  /** Mostra uma seta para a esquerda antes do texto (ex.: "Voltar ao login"). Opcional. */
  comSetaVoltar?: boolean;
  /** Classes extras. Opcional. */
  className?: string;
}

/**
 * Link de texto da tela sobre a garagem (ex.: "Criar conta", "Voltar ao login", "Esqueci minha senha"). Tem área de
 * 44 px de altura. Para que serve: navegação sem cara de botão, no fundo escuro. Acrescentado em 11/12/2026.
 */
export function LinkGaragem({ comSetaVoltar = false, className = '', children, ...props }: LinkGaragemProps) {
  return (
    <Link {...props} className={`${CLASSES_LINK} ${className}`}>
      {comSetaVoltar && <Icone nome="chevron_left" tamanho={18} />}
      {children}
    </Link>
  );
}
