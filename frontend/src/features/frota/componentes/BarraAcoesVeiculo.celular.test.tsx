import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MENSAGEM_VEICULO_BOTAO_CANCELAR,
  MENSAGEM_VEICULO_BOTAO_RASCUNHO,
  MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR,
  MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO,
  MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA,
} from '@/lib/mensagensVeiculos';
import { BarraAcoesVeiculo } from './BarraAcoesVeiculo';

const BASE = { formId: 'form-veiculo', enviando: false, aoCancelar: () => undefined };

/** Lista de classes do primeiro elemento com a abertura dada (ex.: `<aside`). Sem elemento, lista vazia. */
function classesDe(html: string, abertura: RegExp): string[] {
  const trecho = abertura.exec(html)?.[0] ?? '';
  return (trecho.match(/class="([^"]*)"/)?.[1] ?? '').split(' ').filter(Boolean);
}

/** Grupo dos botões (o `div` que junta os botões, dentro da barra). */
function classesDoGrupo(html: string): string[] {
  return classesDe(html, /<div class="flex w-full[^"]*"/);
}

describe('BarraAcoesVeiculo no celular: grupo dos botões em coluna abaixo de 640 px', () => {
  it('cadastro: o grupo é coluna esticada abaixo de sm e linha a partir de sm, sem items-center solto', () => {
    const classes = classesDoGrupo(renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} aoSalvarRascunho={() => undefined} />));

    expect(classes).toEqual(
      expect.arrayContaining(['flex', 'w-full', 'flex-col', 'items-stretch', 'gap-2', 'sm:w-auto', 'sm:flex-row', 'sm:items-center']),
    );
    expect(classes).not.toContain('items-center');
  });

  it('edição: o grupo tem as mesmas classes de coluna e de linha', () => {
    const classes = classesDoGrupo(renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} />));

    expect(classes).toEqual(
      expect.arrayContaining(['flex', 'w-full', 'flex-col', 'items-stretch', 'gap-2', 'sm:w-auto', 'sm:flex-row', 'sm:items-center']),
    );
    expect(classes).not.toContain('items-center');
  });
});

describe('BarraAcoesVeiculo no celular: ordem dos botões no HTML (a mesma de antes)', () => {
  it('cadastro: Cancelar / Voltar, depois Salvar como Rascunho, depois o principal', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} aoSalvarRascunho={() => undefined} />);
    const cancelar = html.indexOf(MENSAGEM_VEICULO_BOTAO_CANCELAR);
    const rascunho = html.indexOf(MENSAGEM_VEICULO_BOTAO_RASCUNHO);
    const principal = html.indexOf(MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR);

    expect(cancelar).toBeGreaterThan(-1);
    expect(cancelar).toBeLessThan(rascunho);
    expect(rascunho).toBeLessThan(principal);
  });

  it('edição: Cancelar / Voltar, depois Salvar Alterações', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} />);
    const cancelar = html.indexOf(MENSAGEM_VEICULO_BOTAO_CANCELAR);
    const principal = html.indexOf(MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO);

    expect(cancelar).toBeGreaterThan(-1);
    expect(cancelar).toBeLessThan(principal);
  });
});

describe('BarraAcoesVeiculo no celular: modo leitura', () => {
  it('o Voltar tem w-full e sm:w-auto e é o único botão da barra', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} somenteLeitura />);
    const classes = classesDe(html, /<button[^>]*>/);

    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA);
    expect(html.match(/<button/g)?.length ?? 0).toBe(1);
    expect(classes).toEqual(expect.arrayContaining(['w-full', 'sm:w-auto']));
  });
});

describe('BarraAcoesVeiculo no celular: a barra continua presa no pé nos dois modos', () => {
  it('cadastro, edição e leitura: aside com sticky, bottom-0 e z-10', () => {
    const htmls = [
      renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} aoSalvarRascunho={() => undefined} />),
      renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} />),
      renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} somenteLeitura />),
    ];

    for (const html of htmls) {
      const classes = classesDe(html, /<aside[^>]*>/);
      expect(classes).toEqual(expect.arrayContaining(['sticky', 'bottom-0', 'z-10']));
    }
  });
});
