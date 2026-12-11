import type { Ref } from 'react';

export interface CabecalhoGaragemProps {
  /** Título da página (um único `h1` por tela). */
  titulo: string;
  /** Texto de apoio abaixo do título. Opcional. */
  subtitulo?: string;
  /** Ref do título, para o foco depois de uma troca de estado (ex.: link inválido, confirmação). */
  tituloRef?: Ref<HTMLHeadingElement>;
}

/**
 * Título sobre a parede da garagem (protótipo Acesso.html, `h1` com a classe `.w`): 30 a 46 px, peso 600, na largura
 * 125%, e subtítulo de 18 px em tom claro. Fica no topo da tela de acesso, acima da barra de campos.
 * Acrescentado em 11/12/2026 para as telas de acesso, recuperação e vínculo com o Google.
 */
export function CabecalhoGaragem({ titulo, subtitulo, tituloRef }: CabecalhoGaragemProps) {
  return (
    <div className="max-w-[560px]">
      <h1
        ref={tituloRef}
        tabIndex={tituloRef === undefined ? undefined : -1}
        className="largura-125 text-balance text-titulo-garagem text-branco focus:outline-none"
      >
        {titulo}
      </h1>
      {subtitulo !== undefined && <p className="mt-3 text-subtitulo-garagem text-sobre-preto-rotulo">{subtitulo}</p>}
    </div>
  );
}
