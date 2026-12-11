import type { ReactNode } from 'react';

export interface FaixaDestaqueProps {
  /** Título da página, em `h1` (uma por página). */
  titulo: string;
  /** Texto de apoio abaixo do título. Opcional. */
  descricao?: ReactNode;
  /** Situação do registro, normalmente uma `Etiqueta` (ex.: "Reservado"). Opcional. */
  situacao?: ReactNode;
  /** Informação principal à direita (ex.: total previsto, placa). Opcional. */
  informacao?: ReactNode;
  /** Ações à direita, como `Botao` (variantes sobre preto). Opcional. */
  acoes?: ReactNode;
  className?: string;
}

/**
 * Faixa preta de abertura de página (`.dkb` do protótipo). Para que serve: abrir o detalhe do veículo, a proposta, o sinistro
 * e a confirmação com título, situação e a informação principal. Tem o `h1` da página. Exemplo:
 * `<FaixaDestaque titulo="Jeep Renegade Longitude" situacao={<Etiqueta status="RESERVADO" />} informacao="AV-00042" />`.
 */
export function FaixaDestaque({ titulo, descricao, situacao, informacao, acoes, className = '' }: FaixaDestaqueProps) {
  return (
    <section
      className={`bg-preto px-[clamp(16px,3.5vw,48px)] py-7 text-branco [&_:focus-visible]:outline-acento-foco-sobre-preto ${className}`}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className="flex min-w-0 flex-col gap-3">
          {situacao && <div>{situacao}</div>}
          <h1 className="text-titulo-pagina largura-125 text-branco">{titulo}</h1>
          {descricao && <p className="text-corpo-denso text-sobre-preto-secundario">{descricao}</p>}
        </div>
        {informacao && <div className="text-sobre-preto">{informacao}</div>}
        {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
      </div>
    </section>
  );
}
