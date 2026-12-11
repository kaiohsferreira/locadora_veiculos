// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { escFechaPainelLateral, focarPainelLateral, reduzirMovimento } from './painelLateral';

function montar(): { titulo: HTMLElement; painel: HTMLElement; rolar: ReturnType<typeof vi.fn> } {
  const painel = document.createElement('aside');
  const titulo = document.createElement('h2');
  titulo.tabIndex = -1;
  painel.appendChild(titulo);
  document.body.appendChild(painel);
  const rolar = vi.fn();
  painel.scrollIntoView = rolar;
  return { titulo, painel, rolar };
}

describe('escFechaPainelLateral', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  function montarPainelComCampo(): { painel: HTMLElement; campo: HTMLInputElement } {
    const painel = document.createElement('aside');
    const campo = document.createElement('input');
    painel.appendChild(campo);
    document.body.appendChild(painel);
    return { painel, campo };
  }

  /** Evento Esc com o alvo dado (o `target` de um evento real vem do foco; aqui é fixado para o teste). */
  function esc(alvo: Element): KeyboardEvent {
    const evento = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    Object.defineProperty(evento, 'target', { value: alvo });
    return evento;
  }

  it('fecha com Esc quando o foco está dentro do painel e nenhum diálogo está aberto', () => {
    const { painel, campo } = montarPainelComCampo();
    expect(escFechaPainelLateral(esc(campo), painel)).toBe(true);
  });

  it('não fecha com outra tecla nem com o foco fora do painel', () => {
    const { painel, campo } = montarPainelComCampo();
    const fora = document.createElement('button');
    document.body.appendChild(fora);
    expect(escFechaPainelLateral(new KeyboardEvent('keydown', { key: 'Enter' }), painel)).toBe(false);
    expect(escFechaPainelLateral(esc(fora), painel)).toBe(false);
    expect(escFechaPainelLateral(esc(campo), null)).toBe(false);
  });

  it('não fecha quando o alvo está dentro de um diálogo (a confirmação de remover foto fica no painel)', () => {
    const { painel } = montarPainelComCampo();
    const dialogo = document.createElement('dialog');
    const botao = document.createElement('button');
    dialogo.appendChild(botao);
    painel.appendChild(dialogo);
    expect(escFechaPainelLateral(esc(botao), painel)).toBe(false);
  });

  it('não fecha enquanto algum diálogo estiver aberto na página', () => {
    const { painel, campo } = montarPainelComCampo();
    const dialogo = document.createElement('dialog');
    dialogo.setAttribute('open', '');
    document.body.appendChild(dialogo);
    expect(escFechaPainelLateral(esc(campo), painel)).toBe(false);
  });
});

describe('focarPainelLateral', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('leva o foco ao título sem rolagem automática e rola o painel com block nearest (movimento normal: smooth)', () => {
    const { titulo, painel, rolar } = montar();
    const focar = vi.spyOn(titulo, 'focus');

    focarPainelLateral(titulo, painel);

    expect(focar).toHaveBeenCalledWith({ preventScroll: true });
    expect(rolar).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
  });

  it('com reduzir movimento no sistema, a rolagem é imediata (behavior auto)', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    const { titulo, painel, rolar } = montar();

    focarPainelLateral(titulo, painel);

    expect(rolar).toHaveBeenCalledWith({ block: 'nearest', behavior: 'auto' });
  });

  it('sem o título, não faz nada', () => {
    const { painel, rolar } = montar();

    focarPainelLateral(null, painel);

    expect(rolar).not.toHaveBeenCalled();
  });

  it('reduzirMovimento: sem matchMedia (jsdom), vale o movimento normal', () => {
    expect(reduzirMovimento()).toBe(false);
  });
});
