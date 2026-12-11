import { useId, type ReactNode } from 'react';

export interface SecaoFormularioProps {
  /** Título da seção (ex.: "Dados do veículo"). Opcional: sem ele a seção não tem nome acessível próprio. */
  titulo?: string;
  /** Texto de ajuda abaixo do título. Opcional. */
  descricao?: ReactNode;
  /** Campos da seção (use `LinhaFormulario` para pôr campos lado a lado). */
  children: ReactNode;
  className?: string;
}

/**
 * Seção de um formulário do back office (`.fs` do protótipo): filete de 1 px acima de cada seção, exceto a primeira, com
 * 28 px de respiro e 20 px entre os blocos. Se tiver título, vira `section` com nome (`aria-labelledby`). Exemplo:
 * `<SecaoFormulario titulo="Dados do veículo"><LinhaFormulario>...</LinhaFormulario></SecaoFormulario>`.
 */
export function SecaoFormulario({ titulo, descricao, children, className = '' }: SecaoFormularioProps) {
  const idTitulo = useId();
  return (
    <section
      aria-labelledby={titulo ? idTitulo : undefined}
      className={`flex flex-col gap-5 border-t border-linha py-7 first:border-t-0 first:pt-0 ${className}`}
    >
      {titulo && (
        <div className="flex flex-col gap-1">
          <h2 id={idTitulo} className="text-subtitulo text-preto">
            {titulo}
          </h2>
          {descricao && <p className="text-corpo-denso text-texto-secundario">{descricao}</p>}
        </div>
      )}
      {children}
    </section>
  );
}
