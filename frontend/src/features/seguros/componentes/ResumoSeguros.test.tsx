import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SEGUROS_RESUMO_INDISPONIVEL } from '@/lib/mensagensSeguros';
import { ResumoSeguros, type ResumoSegurosProps } from './ResumoSeguros';

const BASE: ResumoSegurosProps = {
  totalCadastradas: 37,
  totalAVencer: 4,
  carregando: false,
  aoVerAVencer: vi.fn(),
};

function renderizar(parcial: Partial<ResumoSegurosProps> = {}): string {
  return renderToStaticMarkup(<ResumoSeguros {...BASE} {...parcial} />);
}

describe('ResumoSeguros: frase dos sinistros em aberto', () => {
  it('2 sinistros: "2 sinistros" em negrito preto, depois de "requerem renovação imediata."', () => {
    const html = renderizar({ sinistrosEmAberto: 2 });

    expect(html).toMatch(/<strong class="font-bold text-preto">2 sinistros<\/strong> seguem em aberto\.<\/p>/);
    expect(html.indexOf('requerem renovação imediata.')).toBeLessThan(html.indexOf('2 sinistros'));
  });

  it('1 sinistro: singular, "segue em aberto."', () => {
    const html = renderizar({ sinistrosEmAberto: 1 });

    expect(html).toMatch(/<strong class="font-bold text-preto">1 sinistro<\/strong> segue em aberto\./);
    expect(html).not.toContain('seguem em aberto');
  });

  it('zero: a frase dos sinistros não aparece e o resto do resumo fica igual', () => {
    const html = renderizar({ sinistrosEmAberto: 0 });

    expect(html).not.toContain('em aberto');
    expect(html).toContain('requerem renovação imediata.');
  });

  it('sem o número (carregando ou erro da contagem): a frase não aparece, sem "undefined" nem "0"', () => {
    const html = renderizar({ sinistrosEmAberto: undefined });

    expect(html).not.toContain('em aberto');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('>0<');
  });

  it('sem apólices (erro no resumo) e com sinistros: a frase dos sinistros segue sozinha, em outro parágrafo', () => {
    const html = renderizar({ totalCadastradas: undefined, totalAVencer: undefined, sinistrosEmAberto: 2, carregando: false });

    expect(html).toContain(SEGUROS_RESUMO_INDISPONIVEL);
    expect(html).toMatch(/<p[^>]*><strong class="font-bold text-preto">2 sinistros<\/strong> seguem em aberto\.<\/p>/);
  });

  it('carregando as apólices, a frase dos sinistros não espera: aparece ao lado do esqueleto', () => {
    const html = renderizar({ totalCadastradas: undefined, totalAVencer: undefined, sinistrosEmAberto: 2, carregando: true });

    expect(html).toContain('seguem em aberto.');
    expect(html).not.toContain(SEGUROS_RESUMO_INDISPONIVEL);
  });

  it('erro nas apólices e zero sinistros: só o aviso de indisponível', () => {
    const html = renderizar({ totalCadastradas: undefined, totalAVencer: undefined, sinistrosEmAberto: 0, carregando: false });

    expect(html).toContain(SEGUROS_RESUMO_INDISPONIVEL);
    expect(html).not.toContain('em aberto');
  });
});
