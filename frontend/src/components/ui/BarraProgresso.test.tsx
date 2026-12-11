import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BarraProgresso } from './BarraProgresso';

describe('BarraProgresso', () => {
  it('usa o elemento progress com o valor e o rótulo, e mostra o texto do valor', () => {
    const html = renderToStaticMarkup(
      <BarraProgresso rotulo="Revisão" valor={82} textoValor="8.200 de 10.000 km" />,
    );
    expect(html).toContain('<progress');
    expect(html).toContain('value="82"');
    expect(html).toContain('max="100"');
    expect(html).toContain('aria-label="Revisão"');
    expect(html).toContain('8.200 de 10.000 km');
  });

  it('ajusta valores fora de 0 a 100', () => {
    const acima = renderToStaticMarkup(<BarraProgresso rotulo="R" valor={140} />);
    const abaixo = renderToStaticMarkup(<BarraProgresso rotulo="R" valor={-5} />);
    expect(acima).toContain('value="100"');
    expect(abaixo).toContain('value="0"');
  });

  it('no tom crítico usa o vermelho do erro, e no alerta o laranja de pendente', () => {
    // O & do seletor sai escapado (&amp;) no HTML gerado: confere-se a parte depois dele.
    expect(
      renderToStaticMarkup(<BarraProgresso rotulo="R" valor={100} tom="critico" textoValor="Atrasada" />),
    ).toContain('webkit-progress-value]:bg-erro');
    expect(
      renderToStaticMarkup(<BarraProgresso rotulo="R" valor={50} tom="alerta" textoValor="Quase no limite" />),
    ).toContain('webkit-progress-value]:bg-situacao-pendente-bolinha');
  });

  it('nos tons de alerta e crítico, o texto do valor aparece junto (a cor não basta)', () => {
    const html = renderToStaticMarkup(
      <BarraProgresso rotulo="R" valor={100} tom="critico" textoValor="Atrasada em 300 km" />,
    );
    expect(html).toContain('Atrasada em 300 km');
  });
});
