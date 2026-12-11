import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { STATUS_VEICULO } from '@/types/enums';
import { EtiquetaStatusFrota } from './EtiquetaStatusFrota';

describe('EtiquetaStatusFrota', () => {
  it('sempre mostra o texto da situação, nos seis status', () => {
    const textos = {
      DISPONIVEL: 'Disponível',
      RESERVADO: 'Reservado',
      LOCADO: 'Locado',
      MANUTENCAO: 'Em manutenção',
      VENDIDO: 'Vendido',
      BAIXADO: 'Baixado',
    };
    for (const status of STATUS_VEICULO) {
      expect(renderToStaticMarkup(<EtiquetaStatusFrota status={status} />)).toContain(textos[status]);
    }
  });

  it('LOCADO em tom neutro e MANUTENCAO em tom pendente, com o rótulo da frota', () => {
    const locado = renderToStaticMarkup(<EtiquetaStatusFrota status="LOCADO" />);
    const manutencao = renderToStaticMarkup(<EtiquetaStatusFrota status="MANUTENCAO" />);
    expect(locado).toContain('bg-situacao-neutra-bolinha');
    expect(locado).toContain('Locado');
    expect(manutencao).toContain('bg-situacao-pendente-bolinha');
    expect(manutencao).toContain('Em manutenção');
  });

  it('o ponto de cor é decorativo (o texto já diz a situação)', () => {
    expect(renderToStaticMarkup(<EtiquetaStatusFrota status="DISPONIVEL" />)).toContain('aria-hidden="true"');
  });
});
