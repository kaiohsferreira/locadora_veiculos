import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RodapeOrdensManutencao } from './RodapeOrdensManutencao';

function renderizar(total: number): string {
  return renderToStaticMarkup(
    <RodapeOrdensManutencao
      pagina={1}
      tamanhoPagina={20}
      total={total}
      desabilitada={false}
      aoMudarPagina={vi.fn()}
      aoMudarLinhas={vi.fn()}
    />,
  );
}

describe('RodapeOrdensManutencao (tela 14, G1c)', () => {
  it('com uma ordem, o rótulo é singular: "de 1 ordem de serviço"', () => {
    expect(renderizar(1)).toMatch(/de <span[^>]*>1<\/span> ordem de serviço/);
  });

  it('com zero ou mais de uma, o rótulo é plural', () => {
    expect(renderizar(2)).toMatch(/de <span[^>]*>2<\/span> ordens de serviço/);
    expect(renderizar(0)).not.toContain('ordem de serviço');
  });
});
