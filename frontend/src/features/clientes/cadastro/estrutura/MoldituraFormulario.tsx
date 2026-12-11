import type { FormHTMLAttributes, ReactNode } from 'react';

export interface MoldituraFormularioProps extends Omit<FormHTMLAttributes<HTMLFormElement>, 'children' | 'title'> {
  /** Título do bloco do formulário, em h2 (ex.: "Dados pessoais"). */
  titulo: string;
  /** Texto pequeno à direita do título, na mesma linha (ex.: "Etapa 1 de 3, pessoa física"). Opcional. */
  contexto?: string;
  /** Nome do formulário para leitores de tela (vira `aria-label`). */
  rotuloFormulario: string;
  children: ReactNode;
  className?: string;
}

/**
 * Moldura do formulário do cadastro (`.cd.fm` do protótipo): cartão branco com borda, título e contexto na primeira linha
 * e os campos em coluna. Para que serve: envolver o formulário de uma etapa. É um `form`, então recebe `onSubmit` e demais
 * atributos do formulário. Exemplo:
 * `<MoldituraFormulario titulo="Dados pessoais" contexto="Etapa 1 de 3, pessoa física" rotuloFormulario="Dados pessoais" onSubmit={enviar}>…</MoldituraFormulario>`
 */
export function MoldituraFormulario({
  titulo,
  contexto,
  rotuloFormulario,
  children,
  className = '',
  ...atributos
}: MoldituraFormularioProps) {
  return (
    <form
      aria-label={rotuloFormulario}
      {...atributos}
      className={`m-0 flex min-w-0 flex-[999_1_480px] flex-col gap-5 rounded-painel border border-linha bg-branco p-7 max-w-[760px] ${className}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-titulo-secao font-bold text-preto">{titulo}</h2>
        {contexto && <span className="text-corpo-denso text-texto-secundario">{contexto}</span>}
      </div>
      {children}
    </form>
  );
}
