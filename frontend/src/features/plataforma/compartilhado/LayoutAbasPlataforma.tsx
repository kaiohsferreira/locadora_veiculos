import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { MENSAGEM_COMPRAS_SUBTITULO, MENSAGEM_PLATAFORMA_MENU } from '@/lib/mensagens';
import { AbasPlataforma, type AbaPlataforma } from './AbasPlataforma';

/**
 * O que o layout entrega às páginas pelo contexto do `Outlet`: a referência do único `h1` (destino do foco) e a do link da
 * aba escolhida (a página nova recebe o foco nele quando a troca veio de uma aba).
 */
export interface ContextoAbasPlataforma {
  refTitulo: RefObject<HTMLHeadingElement>;
  refFocoAba: MutableRefObject<HTMLElement | null>;
}

export interface LayoutAbasPlataformaProps {
  /** Título da tela (o mesmo texto do rótulo do menu). */
  titulo: string;
  /** Nome do grupo de abas para leitores de tela. Sem abas, nada é desenhado. */
  rotuloGrupo?: string;
  abas?: readonly AbaPlataforma[];
}

/**
 * Layout das telas de compras da plataforma: trilha, título (`h1`), subtítulo, abas (quando há) e a página atual
 * (`Outlet`). Há um `h1` só, e as páginas recebem a referência dele pelo contexto para devolver o foco ao título.
 */
export function LayoutAbasPlataforma({ titulo, rotuloGrupo, abas }: LayoutAbasPlataformaProps) {
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const refFocoAba = useRef<HTMLElement | null>(null);
  const contexto: ContextoAbasPlataforma = { refTitulo, refFocoAba };
  const { pathname } = useLocation();

  // A página que abriu pela aba lê a referência ao montar; depois de cada troca de caminho, ela é descartada.
  useEffect(() => {
    refFocoAba.current = null;
  }, [pathname]);

  const aoEscolherAba = (link: HTMLAnchorElement) => {
    refFocoAba.current = link;
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col">
        <div className="mb-1 flex flex-wrap items-center gap-2 text-legenda font-semibold uppercase tracking-wide text-texto-suave">
          <span className="text-texto">{MENSAGEM_PLATAFORMA_MENU}</span>
        </div>
        <h1 ref={refTitulo} tabIndex={-1} className="text-titulo text-navy focus:outline-none">
          {titulo}
        </h1>
        <p className="mt-1 text-corpo text-texto-suave">{MENSAGEM_COMPRAS_SUBTITULO}</p>
      </header>
      {abas !== undefined && rotuloGrupo !== undefined && (
        <AbasPlataforma rotuloGrupo={rotuloGrupo} abas={abas} aoEscolher={aoEscolherAba} />
      )}
      <Outlet context={contexto} />
    </div>
  );
}
