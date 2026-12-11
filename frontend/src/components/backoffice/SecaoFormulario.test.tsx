import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SecaoFormulario } from './SecaoFormulario';

describe('SecaoFormulario', () => {
  it('com título, vira section com nome acessível pelo h2 e pelo id', () => {
    const html = renderToStaticMarkup(
      <SecaoFormulario titulo="Dados do veículo">
        <p>Campos</p>
      </SecaoFormulario>,
    );

    expect(html).toContain('<section');
    expect(html).toContain('<h2 id=');
    expect(html).toContain('>Dados do veículo</h2>');
    const id = /aria-labelledby="([^"]+)"/.exec(html)?.[1] ?? '';
    expect(id).not.toBe('');
    expect(html).toContain(`id="${id}"`);
  });

  it('tem o filete acima e tira o da primeira seção (first:)', () => {
    const html = renderToStaticMarkup(<SecaoFormulario titulo="Dados">x</SecaoFormulario>);

    expect(html).toContain('border-t border-linha py-7 first:border-t-0 first:pt-0');
    expect(html).toContain('flex flex-col gap-5');
  });

  it('sem título, não tem nome acessível próprio e não cria o h2', () => {
    const html = renderToStaticMarkup(<SecaoFormulario>x</SecaoFormulario>);

    expect(html).not.toContain('aria-labelledby');
    expect(html).not.toContain('<h2');
  });

  it('a descrição aparece só quando é dada', () => {
    const com = renderToStaticMarkup(
      <SecaoFormulario titulo="Dados" descricao="Preencha como está no documento.">
        x
      </SecaoFormulario>,
    );
    const sem = renderToStaticMarkup(<SecaoFormulario titulo="Dados">x</SecaoFormulario>);

    expect(com).toContain('Preencha como está no documento.');
    expect(sem).not.toContain('text-corpo-denso text-texto-secundario');
  });
});
