import type { ReactNode } from 'react';

export interface BlocoFormularioProps {
  /** Identificador base do bloco (ex.: "endereco"). Gera o id do título para `aria-labelledby`. */
  id: string;
  /** Título do bloco, em h2 (ex.: "Endereço (opcional)"). */
  titulo: string;
  /** Texto de apoio abaixo do título. Opcional. */
  descricao?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Bloco de seção dentro da moldura (`.blk` do protótipo): linha de separação em cima, título em h2 e conteúdo em coluna.
 * Para que serve: agrupar campos ou zonas de envio por assunto (Arquivos, Endereço, Senha de acesso).
 * Exemplo: `<BlocoFormulario id="endereco" titulo="Endereço (opcional)" descricao="Você pode informar agora ou depois.">…</BlocoFormulario>`
 */
export function BlocoFormulario({ id, titulo, descricao, children, className = '' }: BlocoFormularioProps) {
  return (
    <section aria-labelledby={`${id}-titulo`} className={`flex flex-col gap-4 border-t border-linha pt-[22px] ${className}`}>
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-titulo`} className="text-subtitulo text-preto">
          {titulo}
        </h2>
        {descricao && (
          <p id={`${id}-texto`} className="text-corpo-denso text-texto-secundario">
            {descricao}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}
