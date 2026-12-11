import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LivroBackOffice, type LinhaLivro } from './LivroBackOffice';

const LINHAS: readonly LinhaLivro[] = [
  { chave: 'cab', tipo: 'cabecalho', rotulo: 'Receitas' },
  { chave: 'diaria', rotulo: 'Diárias', valor: 'R$ 1.200,00' },
  { chave: 'extra', tipo: 'subitem', rotulo: 'Taxa de entrega', valor: 'R$ 80,00' },
  { chave: 'total', tipo: 'total', rotulo: 'Total', valor: 'R$ 1.280,00' },
];

describe('LivroBackOffice', () => {
  it('cabeçalho tem a linha preta acima e o texto em destaque de linha', () => {
    const html = renderToStaticMarkup(<LivroBackOffice linhas={LINHAS} />);

    expect(html).toContain('border-t border-preto py-3 text-destaque-linha font-bold text-preto');
    expect(html).toContain('>Receitas</dt>');
  });

  it('linha comum tem o filete fino e o valor em peso 600 sem quebra', () => {
    const html = renderToStaticMarkup(<LivroBackOffice linhas={LINHAS} />);

    expect(html).toContain('border-t border-linha py-3 text-preto');
    expect(html).toContain('<dd class="whitespace-nowrap text-right font-semibold ">R$ 1.200,00</dd>');
  });

  it('subitem é recuado (pl-5) e com a cor de apoio escuro', () => {
    const html = renderToStaticMarkup(<LivroBackOffice linhas={LINHAS} />);

    expect(html).toContain('pl-5 text-texto-apoio-escuro');
  });

  it('total tem a linha dupla e o valor no tamanho de total, com largura 125%', () => {
    const html = renderToStaticMarkup(<LivroBackOffice linhas={LINHAS} />);

    expect(html).toContain('border-t-2 border-preto pt-4 pb-0 font-bold text-preto');
    expect(html).toContain('text-valor-total largura-125');
  });

  it('linha sem valor é só o rótulo (sem dd)', () => {
    const html = renderToStaticMarkup(<LivroBackOffice linhas={[{ chave: 'so', rotulo: 'Sem valor' }]} />);

    expect(html).toContain('<dt>Sem valor</dt>');
    expect(html).not.toContain('<dd');
  });
});
