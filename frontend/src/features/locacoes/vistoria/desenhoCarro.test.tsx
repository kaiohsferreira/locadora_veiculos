import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DesenhoAngulo } from './desenhoCarro';

// Trava o desenho do protótipo BoVistoria.html (`.dg svg`): mudar o viewBox, o traço ou o espelhamento quebra o teste.
describe('desenhoCarro (protótipo BoVistoria.html)', () => {
  const ANGULOS = ['FRENTE', 'TRASEIRA', 'LATERAL_ESQUERDA', 'LATERAL_DIREITA'] as const;

  it('as quatro vistas usam o viewBox 0 0 200 120 do protótipo', () => {
    for (const angulo of ANGULOS) {
      const html = renderToStaticMarkup(<DesenhoAngulo angulo={angulo} />);
      expect(html).toContain('viewBox="0 0 200 120"');
    }
  });

  it('traço 2.5, sem preenchimento e na cor do token do texto (currentColor)', () => {
    for (const angulo of ANGULOS) {
      const html = renderToStaticMarkup(<DesenhoAngulo angulo={angulo} />);
      expect(html).toContain('fill="none"');
      expect(html).toContain('stroke="currentColor"');
      expect(html).toContain('stroke-width="2.5"');
      expect(html).toContain('text-texto-secundario');
    }
  });

  it('geometria da frente e da traseira segue o protótipo (caminhos e retângulos)', () => {
    expect(renderToStaticMarkup(<DesenhoAngulo angulo="FRENTE" />)).toContain('d="M52 52 64 22h72l12 30"');
    expect(renderToStaticMarkup(<DesenhoAngulo angulo="FRENTE" />)).toContain('<rect x="36" y="52" width="128" height="40" rx="8"></rect>');
    expect(renderToStaticMarkup(<DesenhoAngulo angulo="TRASEIRA" />)).toContain('d="M54 52 66 24h68l12 28"');
  });

  it('lateral esquerda segue o protótipo; a lateral direita é a mesma com scaleX(-1)', () => {
    const esquerda = renderToStaticMarkup(<DesenhoAngulo angulo="LATERAL_ESQUERDA" />);
    const direita = renderToStaticMarkup(<DesenhoAngulo angulo="LATERAL_DIREITA" />);
    expect(esquerda).toContain('d="M14 86V62q0-8 10-9l28-5 16-20q3-3 9-3h78q9 0 11 8l8 20q8 2 8 10v23h-22M40 86h-26M136 86H78"');
    expect(esquerda).not.toContain('scaleX(-1)');
    expect(direita).toContain('scaleX(-1)');
    expect(direita).toContain('d="M14 86V62q0-8 10-9l28-5 16-20q3-3 9-3h78q9 0 11 8l8 20q8 2 8 10v23h-22M40 86h-26M136 86H78"');
  });
});
