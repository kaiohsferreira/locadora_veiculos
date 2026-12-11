import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BarraAcoesFixa } from './BarraAcoesFixa';

describe('BarraAcoesFixa', () => {
  it('com rotulo, a própria barra vira uma região com aria-label, sem elemento a mais por fora', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesFixa rotulo="Ações do veículo">
        <button type="button">Salvar</button>
      </BarraAcoesFixa>,
    );
    expect(html).toMatch(/^<section aria-label="Ações do veículo" class="sticky bottom-0 /);
    expect(html).toContain('border-t border-linha');
  });

  it('sem rotulo, a barra segue como div, sem região', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesFixa>
        <button type="button">Salvar</button>
      </BarraAcoesFixa>,
    );
    expect(html).toMatch(/^<div class="sticky bottom-0 /);
    expect(html).not.toContain('aria-label');
  });

  it('fica colada na base, com linha fina em cima e fundo branco', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesFixa>
        <button type="button">Avançar</button>
      </BarraAcoesFixa>,
    );
    expect(html).toContain('sticky bottom-0');
    expect(html).toContain('border-t border-linha');
    expect(html).toContain('bg-branco');
    expect(html).toContain('Avançar');
  });

  it('alinha os botões à direita, sem resumo à esquerda', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesFixa>
        <button type="button">Voltar</button>
        <button type="button">Avançar</button>
      </BarraAcoesFixa>,
    );
    expect(html).toContain('class="ml-auto flex flex-wrap items-center gap-2"');
    expect(html.indexOf('Voltar')).toBeGreaterThan(html.indexOf('ml-auto'));
  });

  it('com o prop esquerda, o botão de voltar fica do lado esquerdo e as ações continuam à direita', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesFixa esquerda={<button type="button">Voltar para conferência</button>}>
        <button type="button">Avançar</button>
      </BarraAcoesFixa>,
    );
    expect(html.indexOf('Voltar para conferência')).toBeLessThan(html.indexOf('ml-auto'));
    expect(html.indexOf('Avançar')).toBeGreaterThan(html.indexOf('ml-auto'));
  });

  it('sem o prop esquerda, a barra não renderiza grupo à esquerda', () => {
    const html = renderToStaticMarkup(
      <BarraAcoesFixa>
        <button type="button">Avançar</button>
      </BarraAcoesFixa>,
    );
    expect(html).not.toContain('Voltar para conferência');
  });
});
