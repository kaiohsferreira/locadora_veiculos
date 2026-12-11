import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MENSAGEM_CUSTO_PERIODO_APLICAR,
  MENSAGEM_CUSTO_PERIODO_ATE,
  MENSAGEM_CUSTO_PERIODO_DE,
  MENSAGEM_CUSTO_PERIODO_GRUPO,
} from '@/lib/mensagensCustoResultadoFrota';
import { SeletorPeriodo } from './SeletorPeriodo';

/** O `<input>` ligado ao rótulo dado (pelo `for` do `<label>`), como o leitor de tela o acha. */
function campoDoRotulo(marcado: string, rotulo: string): string | undefined {
  const associacao = new RegExp(`<label for="([^"]+)"[^>]*>${rotulo}`).exec(marcado);
  if (associacao === null) return undefined;
  const id = associacao[1];
  return new RegExp(`<input [^>]*id="${id}"[^>]*>`).exec(marcado)?.[0];
}

describe('SeletorPeriodo', () => {
  it('os dois campos (início e fim) são obrigatórios, e cada um tem o seu próprio rótulo ligado ao campo', () => {
    const marcado = renderToStaticMarkup(<SeletorPeriodo inicial={undefined} aoAplicar={vi.fn()} />);

    const inicio = campoDoRotulo(marcado, MENSAGEM_CUSTO_PERIODO_DE);
    const fim = campoDoRotulo(marcado, MENSAGEM_CUSTO_PERIODO_ATE);
    expect(inicio).toBeDefined();
    expect(fim).toBeDefined();
    expect(inicio).toContain('aria-required="true"');
    expect(fim).toContain('aria-required="true"');
    expect(inicio).not.toBe(fim);
  });

  it('os campos e o Aplicar ficam numa linha que quebra no celular, alinhados pela base', () => {
    const marcado = renderToStaticMarkup(<SeletorPeriodo inicial={undefined} aoAplicar={vi.fn()} />);
    const formulario = /<form [^>]*class="([^"]*)"/.exec(marcado);
    expect(formulario).not.toBeNull();
    expect(formulario?.[1]).toContain('flex-wrap');
    expect(formulario?.[1]).toContain('items-end');
    expect(formulario?.[1]).not.toMatch(/steel|navy/);
  });

  it('o botão Aplicar é o primário do sistema (preto, 44 px)', () => {
    const marcado = renderToStaticMarkup(<SeletorPeriodo inicial={undefined} aoAplicar={vi.fn()} />);
    const botao = /<button[^>]*>Aplicar<\/button>/.exec(marcado)?.[0] ?? '';
    expect(botao).toContain('type="submit"');
    expect(botao).toContain('bg-preto');
  });

  it('tem o grupo com nome, os dois campos obrigatórios e o botão Aplicar', () => {
    const marcado = renderToStaticMarkup(
      <SeletorPeriodo inicial={{ de: '2026-11-01', ate: '2026-11-30' }} aoAplicar={vi.fn()} />,
    );
    expect(marcado).toContain(`aria-label="${MENSAGEM_CUSTO_PERIODO_GRUPO}"`);
    expect(marcado).toContain(MENSAGEM_CUSTO_PERIODO_APLICAR);
    expect(marcado).toContain('aria-required="true"');
  });
});
