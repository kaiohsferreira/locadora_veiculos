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

/** Lista de classes do primeiro elemento com a abertura dada. Sem elemento, lista vazia. */
function classesDe(html: string, abertura: RegExp): string[] {
  const trecho = abertura.exec(html)?.[0] ?? '';
  return (trecho.match(/class="([^"]*)"/)?.[1] ?? '').split(' ').filter(Boolean);
}

describe('BarraAcoesVeiculo: a barra ocupa a largura toda, sem margem negativa (protótipo .ab)', () => {
  it('cadastro: a barra usa a base fixa do projeto e não tem -mx-*', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} aoSalvarRascunho={() => undefined} />);
    const classes = classesDe(html, /<(?:div|section)[^>]*class="[^"]*sticky[^"]*"/);

    expect(classes).toEqual(expect.arrayContaining(['sticky', 'bottom-0', 'z-10', 'border-t', 'px-margem-pagina']));
    expect(html).not.toMatch(/-mx-/);
  });

  it('edição: a barra tem as mesmas classes da base', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} />);
    const classes = classesDe(html, /<(?:div|section)[^>]*class="[^"]*sticky[^"]*"/);

    expect(classes).toEqual(expect.arrayContaining(['sticky', 'bottom-0', 'z-10', 'border-t', 'px-margem-pagina']));
    expect(html).not.toMatch(/-mx-/);
  });
});

describe('BarraAcoesVeiculo: ordem dos botões no HTML', () => {
  it('cadastro: Cancelar / voltar à esquerda, depois Salvar como rascunho, depois o principal', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="cadastro" {...BASE} aoSalvarRascunho={() => undefined} />);
    const cancelar = html.indexOf(MENSAGEM_VEICULO_BOTAO_CANCELAR);
    const rascunho = html.indexOf(MENSAGEM_VEICULO_BOTAO_RASCUNHO);
    const principal = html.indexOf(MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR);

    expect(cancelar).toBeGreaterThan(-1);
    expect(cancelar).toBeLessThan(rascunho);
    expect(rascunho).toBeLessThan(principal);
  });

  it('edição: Cancelar / voltar, depois Salvar alterações', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} />);
    const cancelar = html.indexOf(MENSAGEM_VEICULO_BOTAO_CANCELAR);
    const principal = html.indexOf(MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO);

    expect(cancelar).toBeGreaterThan(-1);
    expect(cancelar).toBeLessThan(principal);
  });
});

describe('BarraAcoesVeiculo: modo leitura', () => {
  it('só tem o botão Voltar', () => {
    const html = renderToStaticMarkup(<BarraAcoesVeiculo modo="edicao" {...BASE} somenteLeitura />);

    expect(html).toContain(MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA);
    expect(html.match(/<button/g)?.length ?? 0).toBe(1);
    expect(html).not.toContain(MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO);
  });
});
