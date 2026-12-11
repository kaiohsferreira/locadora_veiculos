import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { VALOR_AUSENTE } from '@/lib/formatters';
import { BlocoCombustivel } from './BlocoCombustivel';

describe('bloco de combustível da tela 06 (medidor de oito barras, N1 e N10 item 8)', () => {
  it('nível de meio tanque: texto com o oitavo, o nome do ponto e o percentual, e quatro barras cheias', () => {
    const html = renderToStaticMarkup(<BlocoCombustivel nivel={0.5} />);
    expect(html).toContain('4/8, 1/2 tanque (50%)');
    expect(html.match(/bg-preto/g)?.length).toBe(4);
    expect(html.match(/bg-linha"/g)?.length).toBe(4);
    expect(html).toContain('aria-hidden="true"');
  });

  it('devolução com divergência: barras cheias em alerta, texto em destaque e sem pintura preta', () => {
    const html = renderToStaticMarkup(<BlocoCombustivel nivel={0.75} divergente somenteFracao />);
    expect(html).toContain('6/8');
    expect(html).not.toContain('(75%)');
    expect(html).toContain('bg-situacao-pendente-bolinha');
    expect(html).not.toContain('bg-preto"');
  });

  it('oitavo sem nome mostra a fração e o percentual exato, como 3/8 (33%)', () => {
    const html = renderToStaticMarkup(<BlocoCombustivel nivel={0.33} />);
    expect(html).toContain('3/8 (33%)');
  });

  it('somente fração omite o nome e o percentual', () => {
    const html = renderToStaticMarkup(<BlocoCombustivel nivel={0.6} somenteFracao />);
    expect(html).toContain('5/8');
    expect(html).not.toContain('60%');
  });

  it('sem nível, mostra o valor ausente e nenhuma barra', () => {
    const html = renderToStaticMarkup(<BlocoCombustivel nivel={null} />);
    expect(html).toContain(VALOR_AUSENTE);
    expect(html).not.toContain('gap-[3px]');
  });
});
