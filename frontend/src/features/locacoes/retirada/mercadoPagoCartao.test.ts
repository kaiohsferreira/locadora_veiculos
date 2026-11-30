import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

async function ambiente() {
  vi.resetModules();
  const scripts: { src: string; async: boolean; onload: (() => void) | null; onerror: (() => void) | null; remove: ReturnType<typeof vi.fn> }[] = [];
  const janela: { MercadoPago?: unknown } = {};
  vi.stubGlobal('window', janela);
  vi.stubGlobal('document', { createElement: vi.fn(() => ({ src: '', async: false, onload: null, onerror: null, remove: vi.fn() })), head: { appendChild: (script: typeof scripts[number]) => scripts.push(script) } });
  const modulo = await import('./mercadoPagoCartao');
  return { ...modulo, scripts, janela };
}

describe('carregador seguro do SDK oficial', () => {
  it('compartilha carregamento concorrente e só usa a URL oficial fixa', async () => {
    const env = await ambiente();
    const primeiro = env.carregarSdkCartao();
    expect(env.carregarSdkCartao()).toBe(primeiro);
    expect(env.scripts).toHaveLength(1);
    expect(env.scripts[0].src).toBe('https://sdk.mercadopago.com/js/v2');
    const construtor = vi.fn(); env.janela.MercadoPago = construtor;
    env.scripts[0].onload?.();
    expect(await primeiro).toBe(construtor);
  });
  it('falha sanitizada remove script e permite tentativa explícita posterior', async () => {
    const env = await ambiente();
    const falha = expect(env.carregarSdkCartao()).rejects.toThrow('SDK_INDISPONIVEL');
    env.scripts[0].onerror?.(); await falha;
    expect(env.scripts[0].remove).toHaveBeenCalledOnce();
    const nova = env.carregarSdkCartao();
    expect(env.scripts).toHaveLength(2);
    env.janela.MercadoPago = vi.fn(); env.scripts[1].onload?.(); await nova;
  });
  it('limita espera e não repete automaticamente download nem POST', async () => {
    vi.useFakeTimers();
    const env = await ambiente();
    const falha = expect(env.carregarSdkCartao()).rejects.toThrow('SDK_INDISPONIVEL');
    await vi.advanceTimersByTimeAsync(15_000); await falha;
    expect(env.scripts).toHaveLength(1);
    expect(env.scripts[0].remove).toHaveBeenCalledOnce();
  });
  it('load sem construtor é erro recuperável', async () => {
    const env = await ambiente();
    const falha = expect(env.carregarSdkCartao()).rejects.toThrow('SDK_INDISPONIVEL');
    env.scripts[0].onload?.(); await falha;
    expect(env.scripts[0].remove).toHaveBeenCalledOnce();
  });
});
