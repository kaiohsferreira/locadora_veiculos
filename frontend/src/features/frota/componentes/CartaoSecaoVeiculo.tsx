import { useId, type ReactNode } from 'react';

/** Ids das três seções do formulário: o índice "Seções do cadastro" aponta para eles. */
export const ID_SECAO_IDENTIFICACAO = 'secao-identificacao';
export const ID_SECAO_TARIFACAO = 'secao-tarifacao';
export const ID_SECAO_AQUISICAO = 'secao-aquisicao';

export interface CartaoSecaoVeiculoProps {
  /** Título da seção, com o número (ex.: "1. Identificação técnica do veículo"). */
  titulo: string;
  /** Etiqueta em texto secundário à direita do título (ex.: "Dados obrigatórios"). */
  etiqueta: string;
  /** Id da seção, para o índice ao lado ("Seções do cadastro") apontar para ela. */
  id?: string;
  children: ReactNode;
}

/**
 * Seção do formulário da tela 05 (`.fs` do protótipo): título de 20 px, etiqueta à direita e uma linha fina acima de cada
 * seção, menos na primeira. Sem cartão e sem ícone: o protótipo separa as seções só com linhas.
 */
export function CartaoSecaoVeiculo({ titulo, etiqueta, id, children }: CartaoSecaoVeiculoProps) {
  const idTitulo = useId();
  return (
    <section
      id={id}
      aria-labelledby={idTitulo}
      className="flex min-w-0 flex-col gap-5 border-t border-linha py-7 first:border-t-0 first:pt-0"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={idTitulo} className="text-titulo-secao text-preto">
          {titulo}
        </h2>
        <span className="text-corpo-denso text-texto-secundario">{etiqueta}</span>
      </header>
      {children}
    </section>
  );
}
