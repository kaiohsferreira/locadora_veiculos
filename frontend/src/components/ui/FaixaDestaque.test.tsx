import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaixaDestaque } from './FaixaDestaque';

describe('FaixaDestaque', () => {
  it('traz o título em h1 sobre fundo preto', () => {
    const html = renderToStaticMarkup(<FaixaDestaque titulo="Jeep Renegade Longitude" />);
    expect(html).toContain('<h1');
    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('bg-preto');
    expect(html).toContain('text-branco');
  });

  it('mostra situação, informação principal e ações quando informadas', () => {
    const html = renderToStaticMarkup(
      <FaixaDestaque
        titulo="Proposta"
        situacao={<span>Reservado</span>}
        informacao={<span>AV-00042</span>}
        acoes={<button type="button">Voltar</button>}
      />,
    );
    expect(html).toContain('Reservado');
    expect(html).toContain('AV-00042');
    expect(html).toContain('Voltar');
  });
});
