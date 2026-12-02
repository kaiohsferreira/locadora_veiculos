import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Campo } from './Campo';

/** Classe do ícone Material Symbols com esse nome (o `Icone` renderiza o nome como texto do span). */
function classeDoIcone(html: string, nome: string): string {
  const encontrado = new RegExp(`<span class="([^"]*)"[^>]*>${nome}</span>`).exec(html);
  if (encontrado === null) throw new Error(`Ícone ${nome} não encontrado no HTML.`);
  return encontrado[1];
}

describe('Campo: ícone inicial no celular (ocultarIconeInicialNoCelular)', () => {
  it('sem a opção, o ícone inicial não recebe max-sm:hidden', () => {
    const html = renderToStaticMarkup(<Campo rotulo="Data" type="date" iconeInicial="calendar_today" />);
    expect(classeDoIcone(html, 'calendar_today')).not.toContain('max-sm:hidden');
  });

  it('com a opção, o ícone inicial recebe max-sm:hidden', () => {
    const html = renderToStaticMarkup(<Campo rotulo="Data" type="date" iconeInicial="calendar_today" ocultarIconeInicialNoCelular />);
    expect(classeDoIcone(html, 'calendar_today')).toContain('max-sm:hidden');
  });

  it('com a opção e erro, o ícone de erro continua sem max-sm:hidden e o ícone inicial some no celular', () => {
    const html = renderToStaticMarkup(
      <Campo rotulo="Data" type="date" iconeInicial="calendar_today" ocultarIconeInicialNoCelular erro="Informe uma data válida." />,
    );
    expect(html).toContain('Informe uma data válida.');
    expect(classeDoIcone(html, 'error')).not.toContain('max-sm:hidden');
    expect(classeDoIcone(html, 'calendar_today')).toContain('max-sm:hidden');
  });
});
