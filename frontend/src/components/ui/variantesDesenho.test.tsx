import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Select } from './Select';

/**
 * Marcação do visual padrão do redesign. Congela as classes de Campo, Select e Botao: se alguém mudar uma classe do padrão,
 * a tela de outra funcionalidade muda junto, e o teste avisa.
 */

describe('Campo padrão: marcação do redesign (sem prefixo nem sufixo)', () => {
  it('o controle tem 48 px, canto de 6 px e borda de campo, e o rótulo é semibold em preto', () => {
    const html = renderToStaticMarkup(<Campo rotulo="Nome" />);

    expect(html).toContain(
      'w-full rounded-controle border-1.5 bg-branco px-3 text-corpo text-preto transition-colors motion-reduce:transition-none placeholder:text-texto-secundario disabled:cursor-not-allowed disabled:bg-cinza-claro disabled:text-texto-secundario h-12 border-borda-campo hover:border-preto focus:border-preto',
    );
    expect(html).toContain('class="text-corpo-denso font-semibold text-preto"');
    expect(html).not.toContain('R$');
  });
});

describe('Select padrão: marcação do redesign', () => {
  it('a lista continua com a seta à direita em espaço de 40px, em cinza secundário', () => {
    const html = renderToStaticMarkup(<Select rotulo="Status" opcoes={[{ valor: 'a', rotulo: 'A' }]} />);

    expect(html).toContain('appearance-none pr-10');
    expect(html).toContain('border-borda-campo hover:border-preto focus:border-preto');
    expect(html).toContain('text-texto-secundario');
  });
});

describe('Botao padrão: marcação do redesign', () => {
  it('a variante primária é preta, com 48 px de altura mínima e canto de 6 px; desabilitada usa o cinza do .bp', () => {
    const html = renderToStaticMarkup(<Botao>Salvar</Botao>);

    expect(html).toContain(
      'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-controle font-semibold transition-colors motion-reduce:transition-none disabled:cursor-not-allowed bg-preto text-branco enabled:hover:bg-preto-superficie-alta disabled:border-desabilitado-fundo disabled:bg-desabilitado-fundo disabled:text-desabilitado-texto min-h-12 px-6 text-corpo',
    );
  });
});
