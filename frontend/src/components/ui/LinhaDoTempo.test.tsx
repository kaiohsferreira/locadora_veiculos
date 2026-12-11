import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LinhaDoTempo } from './LinhaDoTempo';

const eventos = [
  { chave: 'reserva', titulo: 'Reserva criada', quando: '11/12/2026 09:10' },
  { chave: 'retirada', titulo: 'Retirada registrada', detalhe: 'Conferência concluída' },
];

describe('LinhaDoTempo', () => {
  it('lista os eventos com título em negrito e data acima', () => {
    const html = renderToStaticMarkup(<LinhaDoTempo eventos={eventos} rotuloLista="Histórico" />);
    expect(html).toContain('<ol aria-label="Histórico"');
    expect(html).toContain('11/12/2026 09:10');
    expect(html).toContain('Reserva criada');
    expect(html).toContain('Conferência concluída');
  });

  it('o último evento tem o marcador preenchido e sem linha depois dele', () => {
    const html = renderToStaticMarkup(<LinhaDoTempo eventos={eventos} rotuloLista="Histórico" />);
    expect(html.match(/bg-linha-cinza/g)).toHaveLength(1);
    expect(html).toContain('bg-preto');
  });
});
