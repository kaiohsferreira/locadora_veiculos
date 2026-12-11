import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { MENSAGEM_COMPRAS_SUBTITULO } from '@/lib/mensagens';
import { AbasPlataforma, type AbaPlataforma } from './AbasPlataforma';

/**
 * O que o layout entrega às páginas pelo contexto do `Outlet`: a referência do único `h1` (destino do foco), a do link da
 * aba escolhida (a página nova recebe o foco nele quando a troca veio de uma aba) e o lugar, à direita do título, onde a
 * página põe o campo "Abrir ... pelo código" (nulo até o cabeçalho montar).
 */
export interface ContextoAbasPlataforma {
  refTitulo: RefObject<HTMLHeadingElement>;
  refFocoAba: MutableRefObject<HTMLElement | null>;
  slotCodigo?: HTMLElement | null;
}

export interface LayoutAbasPlataformaProps {
  /** Título da tela (o mesmo texto do rótulo do menu). */
  titulo: string;
  /** Nome do grupo de abas para leitores de tela. Sem abas, nada é desenhado. */
  rotuloGrupo?: string;
  abas?: readonly AbaPlataforma[];
}

/**
 * Layout das telas de compras da plataforma (protótipo `PlReservas.html`): o contêiner do back office, o cabeçalho com
 * título (`h1`), subtítulo e o lugar do campo de código à direita, as abas (quando há) e a página atual (`Outlet`). Há um
 * `h1` só, e as páginas recebem a referência dele pelo contexto para devolver o foco ao título.
 */
export function LayoutAbasPlataforma({ titulo, rotuloGrupo, abas }: LayoutAbasPlataformaProps) {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const refFocoAba = useRef<HTMLElement | null>(null);
  const [slotCodigo, definirSlotCodigo] = useState<HTMLElement | null>(null);
  const contexto: ContextoAbasPlataforma = { refTitulo, refFocoAba, slotCodigo };
  const { pathname } = useLocation();

  // A página que abriu pela aba lê a referência ao montar; depois de cada troca de caminho, ela é descartada.
  useEffect(() => {
    refFocoAba.current = null;
  }, [pathname]);

  const aoEscolherAba = (link: HTMLAnchorElement) => {
    refFocoAba.current = link;
  };

  return (
    <ConteudoBackOffice>
      <CabecalhoPaginaBackOffice
        titulo={titulo}
        refTitulo={refTitulo}
        descricao={MENSAGEM_COMPRAS_SUBTITULO}
        acoes={<div ref={definirSlotCodigo} className="w-full sm:w-auto" />}
      />
      {abas !== undefined && rotuloGrupo !== undefined && (
        <AbasPlataforma rotuloGrupo={rotuloGrupo} abas={abas} aoEscolher={aoEscolherAba} />
      )}
      <Outlet context={contexto} />
    </ConteudoBackOffice>
  );
}
