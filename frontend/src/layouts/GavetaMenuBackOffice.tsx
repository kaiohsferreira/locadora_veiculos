import { useEffect, useRef, type RefObject, type SyntheticEvent } from 'react';
import { Icone } from '@/components/ui/Icone';
import { decidirFechamentoNativo } from '@/components/ui/decisaoGaveta';
import { MENSAGEM_FECHAR_MENU, MENSAGEM_MENU_BACKOFFICE } from '@/lib/mensagensBackOffice';
import { ConteudoMenuBackOffice } from './ConteudoMenuBackOffice';

/** Largura de lg (1024 px): a partir dela a barra lateral volta e a gaveta fecha sozinha. */
const CONSULTA_LARGURA_LG = '(min-width: 1024px)';

export interface GavetaMenuBackOfficeProps {
  /** Id do diálogo: o botão do cabeçalho aponta para ele em aria-controls enquanto a gaveta está aberta. */
  id: string;
  aoFechar: () => void;
  /** Botão "Abrir menu": recebe o foco de volta quando a gaveta fecha. */
  refGatilho: RefObject<HTMLButtonElement>;
  /** Conteúdo principal (`<main id="conteudo">`): recebe o foco quando o botão não pode recebê-lo (ex.: 1024 px com a gaveta aberta). */
  refConteudo: RefObject<HTMLElement>;
}

/**
 * Gaveta do menu abaixo de lg: `<dialog>` nativo aberto com `showModal()` (foco preso, resto inerte, Esc como "cancel").
 * Só existe no DOM enquanto está aberta. Mostra os mesmos módulos da linha do cabeçalho, pela esquerda, sem animação.
 */
export function GavetaMenuBackOffice({ id, aoFechar, refGatilho, refConteudo }: GavetaMenuBackOfficeProps) {
  const refDialogo = useRef<HTMLDialogElement>(null);
  const refBotaoFechar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialogo = refDialogo.current;
    if (!dialogo) return undefined;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!dialogo.open) dialogo.showModal();
    refBotaoFechar.current?.focus();

    // Gatilho e conteúdo são lidos na montagem (ambos existem enquanto o layout existir).
    const gatilho = refGatilho.current;
    const conteudo = refConteudo.current;
    return () => {
      if (dialogo.open) dialogo.close();
      document.body.style.overflow = overflowAnterior;
      gatilho?.focus();
      // A partir de lg o gatilho fica escondido (display:none) e o foco não entra nele: sem foco no gatilho, vai ao conteúdo,
      // sem rolar a página (preventScroll; sem a opção, o foco rola o main para dentro da janela).
      if (document.activeElement !== gatilho) conteudo?.focus({ preventScroll: true });
    };
  }, [refGatilho, refConteudo]);

  // Janela alargada até lg com a gaveta aberta: a gaveta fecha e a barra lateral volta. Sem matchMedia (ambiente de teste), não escuta.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;

    const consulta = window.matchMedia(CONSULTA_LARGURA_LG);
    function aoMudarLargura(evento: MediaQueryListEvent) {
      if (evento.matches) aoFechar();
    }
    consulta.addEventListener('change', aoMudarLargura);
    return () => consulta.removeEventListener('change', aoMudarLargura);
  }, [aoFechar]);

  // Clique no fundo escurecido: o alvo do clique é o próprio `<dialog>` (o painel ocupa só a faixa da esquerda).
  useEffect(() => {
    const dialogo = refDialogo.current;
    if (!dialogo) return undefined;

    function aoClicarNoFundo(evento: globalThis.MouseEvent) {
      if (evento.target === dialogo) aoFechar();
    }

    dialogo.addEventListener('click', aoClicarNoFundo);
    return () => dialogo.removeEventListener('click', aoClicarNoFundo);
  }, [aoFechar]);

  /** Esc: o React decide o fechamento (o navegador não fecha sozinho). Um "cancel" de diálogo aninhado não é deste menu. */
  function aoCancelar(evento: SyntheticEvent<HTMLDialogElement>) {
    if (evento.target !== evento.currentTarget) return;
    evento.preventDefault();
    aoFechar();
  }

  /**
   * Fechamento que não veio do React: o navegador pode fechar o diálogo sozinho (ex.: Esc repetido), mesmo com o "cancel"
   * cancelado. Este menu nunca fica bloqueado (não tem envio em curso, então `bloqueada` é sempre false): o fechamento
   * nativo sempre avisa quem controla o estado. Um "close" atrasado (diálogo já aberto de novo, no StrictMode) ou de
   * elemento que já saiu da página é ignorado pela decisão.
   */
  function aoFecharNativo() {
    const dialogo = refDialogo.current;
    const decisao = decidirFechamentoNativo({
      bloqueada: false,
      conectada: dialogo?.isConnected === true,
      aberta: dialogo?.open === true,
    });
    if (decisao === 'avisar') aoFechar();
  }

  return (
    <dialog
      ref={refDialogo}
      id={id}
      aria-label={MENSAGEM_MENU_BACKOFFICE}
      onCancel={aoCancelar}
      onClose={aoFecharNativo}
      className="fixed inset-y-0 left-0 right-auto m-0 h-full max-h-none w-72 max-w-[85vw] flex-col border-r border-preto-borda bg-preto p-0 text-sobre-preto backdrop:bg-preto/40 open:flex"
    >
      <ConteudoMenuBackOffice
        aoNavegar={aoFechar}
        botaoFechar={
          <button
            ref={refBotaoFechar}
            type="button"
            onClick={aoFechar}
            aria-label={MENSAGEM_FECHAR_MENU}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-controle text-sobre-preto-secundario transition-colors hover:bg-preto-superficie hover:text-sobre-preto"
          >
            <Icone nome="close" />
          </button>
        }
      />
    </dialog>
  );
}
