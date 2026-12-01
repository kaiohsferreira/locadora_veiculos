// @vitest-environment jsdom
import '@/test/clique';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Modal } from './Modal';
import { decidirFechamentoDialogo } from './fechamentoDialogo';

describe('Modal com diálogo aninhado (Esc)', () => {
  function dialogos(): HTMLDialogElement[] {
    return Array.from(document.querySelectorAll('dialog'));
  }

  function cancelar(dialogo: HTMLDialogElement): void {
    fireEvent(dialogo, new Event('cancel', { cancelable: true }));
  }

  it('Esc no modal sozinho fecha o modal', () => {
    const aoFechar = vi.fn();
    render(
      <Modal aberto aoFechar={aoFechar} titulo="Janela">
        <p>conteúdo</p>
      </Modal>,
    );

    cancelar(dialogos()[0]);

    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('Esc no modal de dentro fecha só o de dentro: o de fora não é avisado', () => {
    const aoFecharFora = vi.fn();
    const aoFecharDentro = vi.fn();
    render(
      <Modal aberto aoFechar={aoFecharFora} titulo="Janela">
        <Modal aberto aoFechar={aoFecharDentro} titulo="Confirmar">
          <p>dentro</p>
        </Modal>
      </Modal>,
    );

    cancelar(dialogos()[1]);

    expect(aoFecharDentro).toHaveBeenCalledTimes(1);
    expect(aoFecharFora).not.toHaveBeenCalled();
  });

  it('Esc no modal de fora continua fechando o de fora, com o de dentro aberto', () => {
    const aoFecharFora = vi.fn();
    const aoFecharDentro = vi.fn();
    render(
      <Modal aberto aoFechar={aoFecharFora} titulo="Janela">
        <Modal aberto aoFechar={aoFecharDentro} titulo="Confirmar">
          <p>dentro</p>
        </Modal>
      </Modal>,
    );

    cancelar(dialogos()[0]);

    expect(aoFecharFora).toHaveBeenCalledTimes(1);
    expect(aoFecharDentro).not.toHaveBeenCalled();
  });

  it('um close do diálogo de dentro não chama o aoFechar do de fora e não atrapalha o fechamento seguinte dele', () => {
    const aoFecharFora = vi.fn();
    const aoFecharDentro = vi.fn();
    render(
      <Modal aberto aoFechar={aoFecharFora} titulo="Janela">
        <Modal aberto aoFechar={aoFecharDentro} titulo="Confirmar">
          <p>dentro</p>
        </Modal>
      </Modal>,
    );

    // O navegador tira o open antes de disparar o close: o evento chega com o diálogo já fechado.
    dialogos()[1].removeAttribute('open');
    fireEvent(dialogos()[1], new Event('close'));

    expect(aoFecharDentro).toHaveBeenCalledTimes(1);
    expect(aoFecharFora).not.toHaveBeenCalled();

    cancelar(dialogos()[0]);

    expect(aoFecharFora).toHaveBeenCalledTimes(1);
  });

  it('cada diálogo responde só ao próprio close: com os dois fechados pelo navegador, o close do de dentro não avisa o de fora', () => {
    const aoFecharFora = vi.fn();
    const aoFecharDentro = vi.fn();
    render(
      <Modal aberto aoFechar={aoFecharFora} titulo="Janela">
        <Modal aberto aoFechar={aoFecharDentro} titulo="Confirmar">
          <p>dentro</p>
        </Modal>
      </Modal>,
    );

    // O navegador fecha os dois no mesmo instante; o close do de dentro chega primeiro.
    dialogos()[0].removeAttribute('open');
    dialogos()[1].removeAttribute('open');
    fireEvent(dialogos()[1], new Event('close'));

    expect(aoFecharDentro).toHaveBeenCalledTimes(1);
    expect(aoFecharFora).not.toHaveBeenCalled();

    fireEvent(dialogos()[0], new Event('close'));

    expect(aoFecharFora).toHaveBeenCalledTimes(1);
    expect(aoFecharDentro).toHaveBeenCalledTimes(1);
  });

  it('guarda de regressão: um close nativo no próprio diálogo, sozinho, continua avisando o aoFechar', () => {
    const aoFechar = vi.fn();
    render(
      <Modal aberto aoFechar={aoFechar} titulo="Janela">
        <p>conteúdo</p>
      </Modal>,
    );

    // O navegador tira o open antes de disparar o close: o evento chega com o diálogo já fechado.
    dialogos()[0].removeAttribute('open');
    fireEvent(dialogos()[0], new Event('close'));

    expect(aoFechar).toHaveBeenCalledTimes(1);
  });
});

describe('decidirFechamentoDialogo (Esc, clique no fundo e fechamento nativo, com e sem a trava)', () => {
  const livre = { fechamentoBloqueado: false, fecharAoClicarFora: true };
  const travado = { fechamentoBloqueado: true, fecharAoClicarFora: true };

  it('sem a trava, o Esc, o clique no fundo e o fechamento nativo fecham (avisam o pai)', () => {
    expect(decidirFechamentoDialogo('esc', livre)).toBe('fechar');
    expect(decidirFechamentoDialogo('fundo', livre)).toBe('fechar');
    expect(decidirFechamentoDialogo('nativo', livre)).toBe('fechar');
  });

  it('com a trava, o Esc e o clique no fundo não fecham, e o fechamento nativo reabre o diálogo', () => {
    expect(decidirFechamentoDialogo('esc', travado)).toBe('manter');
    expect(decidirFechamentoDialogo('fundo', travado)).toBe('manter');
    expect(decidirFechamentoDialogo('nativo', travado)).toBe('reabrir');
  });

  it('clique no fundo desligado (fecharAoClicarFora=false) nunca fecha; o Esc continua valendo', () => {
    const semFundo = { fechamentoBloqueado: false, fecharAoClicarFora: false };

    expect(decidirFechamentoDialogo('fundo', semFundo)).toBe('manter');
    expect(decidirFechamentoDialogo('esc', semFundo)).toBe('fechar');
  });
});

describe('Modal', () => {
  it('sem a trava (padrão), o X continua ligado', () => {
    const html = renderToStaticMarkup(
      <Modal aberto aoFechar={() => undefined} titulo="Janela">
        conteúdo
      </Modal>,
    );

    expect(html).toContain('aria-label="Fechar"');
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*aria-label="Fechar"/);
  });

  it('com o fechamento travado, o X vem desligado', () => {
    const html = renderToStaticMarkup(
      <Modal aberto aoFechar={() => undefined} titulo="Janela" fechamentoBloqueado>
        conteúdo
      </Modal>,
    );

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Fechar"/);
  });

  it('fechado, não renderiza nada', () => {
    const html = renderToStaticMarkup(
      <Modal aberto={false} aoFechar={() => undefined} titulo="Janela">
        conteúdo
      </Modal>,
    );

    expect(html).toBe('');
  });
});

function dialogos(): HTMLDialogElement[] {
  return Array.from(document.querySelectorAll('dialog'));
}

/** Fechamento como no Chromium: tira o open agora e dispara o "close" depois (numa tarefa seguinte), não na hora. */
function fecharComoNavegador(this: HTMLDialogElement): void {
  if (!this.hasAttribute('open')) return;
  this.removeAttribute('open');
  queueMicrotask(() => this.dispatchEvent(new Event('close')));
}

/** Deixa rodar os eventos que o navegador dispararia depois (o "close" enfileirado). */
async function esperarEventos(): Promise<void> {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

function Janela({
  aberto,
  bloqueada = false,
  aoFechar,
}: {
  aberto: boolean;
  bloqueada?: boolean;
  aoFechar: () => void;
}) {
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Janela" fechamentoBloqueado={bloqueada}>
      <p>conteúdo</p>
    </Modal>
  );
}

describe('Modal: fechamento pelo navegador depois de fechar e reabrir (close assíncrono)', () => {
  const fechamentoOriginal = HTMLDialogElement.prototype.close;

  beforeEach(() => {
    HTMLDialogElement.prototype.close = fecharComoNavegador;
  });

  afterEach(() => {
    HTMLDialogElement.prototype.close = fechamentoOriginal;
  });

  it('defeito: fechado pelo componente e reaberto, um fechamento feito pelo navegador avisa o aoFechar exatamente uma vez', async () => {
    const aoFechar = vi.fn();
    const tela = render(<Janela aberto aoFechar={aoFechar} />);
    tela.rerender(<Janela aberto={false} aoFechar={aoFechar} />);
    await esperarEventos();
    tela.rerender(<Janela aberto aoFechar={aoFechar} />);

    dialogos()[0].close();
    await esperarEventos();

    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it('o mesmo caso com fechamento travado: o diálogo volta a abrir e o aoFechar não é chamado', async () => {
    const aoFechar = vi.fn();
    const tela = render(<Janela aberto bloqueada aoFechar={aoFechar} />);
    tela.rerender(<Janela aberto={false} bloqueada aoFechar={aoFechar} />);
    await esperarEventos();
    tela.rerender(<Janela aberto bloqueada aoFechar={aoFechar} />);

    dialogos()[0].close();
    await esperarEventos();

    expect(aoFechar).not.toHaveBeenCalled();
    expect(dialogos()[0].hasAttribute('open')).toBe(true);
  });

  it('um close atrasado com o diálogo aberto é ignorado: o modal segue aberto e o aoFechar não é chamado', async () => {
    const aoFechar = vi.fn();
    render(<Janela aberto aoFechar={aoFechar} />);

    fireEvent(dialogos()[0], new Event('close'));
    await esperarEventos();

    expect(aoFechar).not.toHaveBeenCalled();
    expect(dialogos()[0].hasAttribute('open')).toBe(true);
  });

  it('com StrictMode (o efeito fecha e reabre na montagem), o modal abre, fica aberto e não chama o aoFechar', async () => {
    const aoFechar = vi.fn();
    render(
      <StrictMode>
        <Janela aberto aoFechar={aoFechar} />
      </StrictMode>,
    );
    await esperarEventos();

    expect(dialogos()[0].hasAttribute('open')).toBe(true);
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it('fechado pelo componente, o close desse fechamento não chama o aoFechar', async () => {
    const aoFechar = vi.fn();
    const tela = render(<Janela aberto aoFechar={aoFechar} />);

    tela.rerender(<Janela aberto={false} aoFechar={aoFechar} />);
    await esperarEventos();

    expect(aoFechar).not.toHaveBeenCalled();
  });
});
