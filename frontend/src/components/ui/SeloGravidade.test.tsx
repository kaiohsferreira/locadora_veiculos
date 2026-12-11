import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SeloGravidade } from './SeloGravidade';
import { estiloSeloGravidade } from './estiloSeloGravidade';

describe('estiloSeloGravidade', () => {
  it('Leve usa a situação neutra, Média a pendente e Grave a de atraso (redesign)', () => {
    expect(estiloSeloGravidade('LEVE').cores).toBe('bg-situacao-neutra-fundo text-situacao-neutra-texto');
    expect(estiloSeloGravidade('MEDIA').cores).toBe('bg-situacao-pendente-fundo text-situacao-pendente-texto');
    expect(estiloSeloGravidade('GRAVE').cores).toBe('bg-situacao-atraso-fundo text-situacao-atraso-texto');
  });

  it('ícones: info para Leve, report_problem para Média e error para Grave', () => {
    expect(estiloSeloGravidade('LEVE').icone).toBe('info');
    expect(estiloSeloGravidade('MEDIA').icone).toBe('report_problem');
    expect(estiloSeloGravidade('GRAVE').icone).toBe('error');
  });
});

describe('SeloGravidade', () => {
  it('mostra o nome da gravidade como texto, não só a cor', () => {
    expect(renderToStaticMarkup(<SeloGravidade gravidade="LEVE" />)).toContain('Leve');
    expect(renderToStaticMarkup(<SeloGravidade gravidade="MEDIA" />)).toContain('Média');
    expect(renderToStaticMarkup(<SeloGravidade gravidade="GRAVE" />)).toContain('Grave');
  });

  it('aplica as cores da situação da gravidade e o texto em negrito', () => {
    const html = renderToStaticMarkup(<SeloGravidade gravidade="MEDIA" />);

    expect(html).toContain('bg-situacao-pendente-fundo');
    expect(html).toContain('text-situacao-pendente-texto');
    expect(html).toContain('font-semibold');
    expect(html).not.toContain('bg-situacao-neutra-fundo');
  });
});
