import { useEffect, useId, useRef, type ReactNode, type SyntheticEvent } from 'react';
import { Icone } from './Icone';
import { decidirFechamentoDialogo } from './fechamentoDialogo';

export type TamanhoModal = 'pequeno' | 'medio' | 'grande';

export interface ModalProps {
  /** Controla se o modal está visível. */
  aberto: boolean;
  /** Chamado ao clicar em Fechar, pressionar Esc ou clicar fora (se permitido). */
  aoFechar: () => void;
  /** Título do diálogo (anunciado pelos leitores de tela). */
  titulo: string;
  /** Texto de apoio abaixo do título. */
  descricao?: string;
  children: ReactNode;
  /** Área de ações no rodapé (ex.: botões Cancelar e Confirmar). */
  rodape?: ReactNode;
  /** Padrão: medio. */
  tamanho?: TamanhoModal;
  /** Fecha ao clicar no fundo escurecido. Padrão: true. */
  fecharAoClicarFora?: boolean;
  /**
   * Trava o fechamento enquanto a ação do diálogo está em andamento (ex.: envio): X e Esc não fecham, o clique no fundo é
   * ignorado. Padrão: false (o comportamento de sempre).
   */
  fechamentoBloqueado?: boolean;
}

const LARGURA_MODAL: Readonly<Record<TamanhoModal, string>> = {
  pequeno: 'max-w-md',
  medio: 'max-w-lg',
  grande: 'max-w-3xl',
};

const SELETOR_FOCAVEIS = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Diálogo modal acessível. Para que serve: confirmar uma ação ou mostrar um formulário curto sem trocar de página.
 * Visual do redesign: canto de 12 px, sem sombra, fundo do fundo em preto transparente. Não tem classe equivalente no
 * protótipo. Exemplo: `<Modal aberto={aberto} aoFechar={fechar} titulo="Cancelar reserva" rodape={<Botao>...</Botao>}>...</Modal>`.
 *
 * Sobre o `<dialog>` nativo aberto com `showModal()`:
 * o navegador prende o foco no diálogo e torna o resto da página inerte.
 * Esc fecha, a rolagem da página fica travada e o foco volta ao elemento que
 * abriu o modal. O estado continua controlado pelo React (`aberto`/`aoFechar`).
 */
export function Modal({
  aberto,
  aoFechar,
  titulo,
  descricao,
  children,
  rodape,
  tamanho = 'medio',
  fecharAoClicarFora = true,
  fechamentoBloqueado = false,
}: ModalProps) {
  const idTitulo = useId();
  const idDescricao = useId();
  const refDialogo = useRef<HTMLDialogElement>(null);
  const refConteudo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialogo = refDialogo.current;
    if (!aberto || !dialogo) return undefined;

    const elementoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (!dialogo.open) dialogo.showModal();

    // Foco inicial: primeiro controle do conteúdo; se não houver, o botão Fechar.
    const primeiroDoConteudo = refConteudo.current?.querySelector<HTMLElement>(SELETOR_FOCAVEIS);
    primeiroDoConteudo?.focus();

    return () => {
      if (dialogo.open) dialogo.close();
      document.body.style.overflow = overflowAnterior;
      elementoAnterior?.focus();
    };
  }, [aberto]);

  // Clique no fundo escurecido: o evento chega com o próprio <dialog> como alvo.
  // O equivalente por teclado é o Esc (evento "cancel" abaixo).
  useEffect(() => {
    const dialogo = refDialogo.current;
    if (!aberto || !dialogo || !fecharAoClicarFora || fechamentoBloqueado) return undefined;

    function aoClicarNoFundo(evento: globalThis.MouseEvent) {
      if (evento.target === dialogo && decidirFechamentoDialogo('fundo', { fechamentoBloqueado, fecharAoClicarFora }) === 'fechar') {
        aoFechar();
      }
    }

    dialogo.addEventListener('click', aoClicarNoFundo);
    return () => dialogo.removeEventListener('click', aoClicarNoFundo);
  }, [aberto, fecharAoClicarFora, fechamentoBloqueado, aoFechar]);

  /** Esc dispara "cancel" no diálogo nativo: quem fecha é o React, via aoFechar (salvo com o fechamento travado). Um "cancel" de diálogo aninhado não é deste modal e é ignorado. */
  function aoCancelar(evento: SyntheticEvent<HTMLDialogElement>) {
    if (evento.target !== evento.currentTarget) return;
    evento.preventDefault();
    if (decidirFechamentoDialogo('esc', { fechamentoBloqueado, fecharAoClicarFora }) === 'fechar') aoFechar();
  }

  /**
   * "close" do diálogo. Decide pelo estado real na hora do evento: um "close" de diálogo aninhado, um diálogo que já saiu da
   * página ou que está aberto (um fechamento atrasado que o próprio código já desfez) são ignorados; o que sobra foi o navegador
   * que fechou, e então o diálogo reabre (com a trava) ou o aoFechar é chamado.
   */
  function aoFecharNativo(evento: SyntheticEvent<HTMLDialogElement>) {
    if (evento.target !== evento.currentTarget) return;
    const dialogo = refDialogo.current;
    if (!dialogo || !dialogo.isConnected || dialogo.open) return;
    const decisao = decidirFechamentoDialogo('nativo', { fechamentoBloqueado, fecharAoClicarFora });
    if (decisao === 'reabrir') {
      dialogo.showModal();
      return;
    }
    aoFechar();
  }

  if (!aberto) return null;

  return (
    <dialog
      ref={refDialogo}
      aria-labelledby={idTitulo}
      aria-describedby={descricao ? idDescricao : undefined}
      onCancel={aoCancelar}
      onClose={aoFecharNativo}
      className={`w-[calc(100%-2rem)] rounded-painel bg-branco p-0 text-preto backdrop:bg-preto/60 ${LARGURA_MODAL[tamanho]}`}
    >
      <div className="flex max-h-[85vh] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-linha px-6 py-4">
          <div>
            <h2 id={idTitulo} className="text-titulo-secao text-preto">
              {titulo}
            </h2>
            {descricao && (
              <p id={idDescricao} className="mt-1 text-corpo-denso text-texto-secundario">
                {descricao}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={aoFechar}
            disabled={fechamentoBloqueado}
            aria-label="Fechar"
            className="-mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-controle text-texto-secundario transition-colors motion-reduce:transition-none hover:bg-cinza-medio hover:text-preto disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icone nome="close" />
          </button>
        </header>
        <div ref={refConteudo} className="overflow-y-auto px-6 py-4 text-apoio-leitura">
          {children}
        </div>
        {rodape && (
          <footer className="flex flex-wrap justify-end gap-2 border-t border-linha px-6 py-4">{rodape}</footer>
        )}
      </div>
    </dialog>
  );
}
