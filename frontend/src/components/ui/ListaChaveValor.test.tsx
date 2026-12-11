import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ListaChaveValor } from './ListaChaveValor';

describe('ListaChaveValor', () => {
  it('mostra rótulo e valor em lista de definições', () => {
    const html = renderToStaticMarkup(
      <ListaChaveValor itens={[{ chave: 'diaria', rotulo: 'Diária', valor: 'R$ 224,90' }]} />,
    );
    expect(html).toContain('<dl');
    expect(html).toContain('<dt class="text-texto-secundario">Diária</dt>');
    expect(html).toContain('R$ 224,90');
  });

  it('marca a linha de total com a linha preta e o valor grande', () => {
    const html = renderToStaticMarkup(
      <ListaChaveValor itens={[{ chave: 'total', rotulo: 'Total previsto', valor: 'R$ 899,60', total: true }]} />,
    );
    expect(html).toContain('border-t border-preto pt-4');
    expect(html).toContain('text-valor-total');
    expect(html).toContain('largura-125');
  });
});
