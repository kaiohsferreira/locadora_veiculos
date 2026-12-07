import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CampoBuscaPessoa } from './CampoBuscaPessoa';

function montar(dicaRecusa: string | undefined, comFiltros: boolean): string {
  return renderToStaticMarkup(
    <CampoBuscaPessoa
      rotuloBusca="Buscar funcionário"
      dicaRecusa={dicaRecusa}
      valor=""
      aoMudar={() => undefined}
      aoEnviar={() => undefined}
      filtros={comFiltros ? <span>filtro de situação</span> : undefined}
    />,
  );
}

function ocorrencias(html: string, trecho: string): number {
  return html.split(trecho).length - 1;
}

// Trava de classe (R14), não prova de layout: a prova no navegador é do orquestrador.
describe('CampoBuscaPessoa: topo alinhado (R11)', () => {
  it('nenhuma linha usa items-end, sem dica e sem filtros', () => {
    expect(montar(undefined, false)).not.toContain('items-end');
  });

  it('nenhuma linha usa items-end, com dica de recusa e sem filtros', () => {
    expect(montar('Termo recusado.', false)).not.toContain('items-end');
  });

  it('nenhuma linha usa items-end, com dica de recusa e com filtros', () => {
    expect(montar('Termo recusado.', true)).not.toContain('items-end');
  });

  it('as três linhas (formulário, campo e filtros) usam items-start, com filtros', () => {
    expect(ocorrencias(montar(undefined, true), 'items-start')).toBe(3);
  });

  it('sem filtros, as duas linhas (formulário e campo) usam items-start', () => {
    expect(ocorrencias(montar(undefined, false), 'items-start')).toBe(2);
  });

  it('com a dica de recusa visível, o campo segue alinhado pelo topo', () => {
    const html = montar('Termo recusado.', true);

    expect(html).toContain('role="alert"');
    expect(ocorrencias(html, 'items-start')).toBe(3);
  });

  // R11 (retrabalho F-A): abaixo de sm a linha do campo ocupa a largura do formulário, com ou sem a dica.
  it('a linha do campo ocupa a largura do miolo abaixo de sm e volta ao tamanho do conteúdo em sm', () => {
    const linhaDoCampo = 'class="flex w-full flex-wrap items-start gap-4 sm:w-auto"';

    expect(montar(undefined, false)).toContain(linhaDoCampo);
    expect(montar('Termo recusado.', false)).toContain(linhaDoCampo);
    expect(montar('Termo recusado.', true)).toContain(linhaDoCampo);
  });

  it('o campo continua ocupando 100% da linha abaixo de sm e a largura fixa só a partir de sm', () => {
    expect(montar('Termo recusado.', false)).toContain('class="w-full min-w-0 sm:w-[28rem]"');
  });
});
