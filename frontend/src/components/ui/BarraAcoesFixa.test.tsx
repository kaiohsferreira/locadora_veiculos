import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BarraAcoesFixa } from './BarraAcoesFixa';

describe('BarraAcoesFixa', () => {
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
});
