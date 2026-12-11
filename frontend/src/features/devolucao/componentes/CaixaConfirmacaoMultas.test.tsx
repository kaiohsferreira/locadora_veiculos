import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGENS_MULTAS_LOCACAO as M } from '@/lib/mensagensMultasLocacao';
import { CaixaConfirmacaoMultas } from './CaixaConfirmacaoMultas';

function renderizar(parcial: Partial<Parameters<typeof CaixaConfirmacaoMultas>[0]> = {}): string {
  return renderToStaticMarkup(
    <CaixaConfirmacaoMultas podeConfirmar podeCancelar consultando={false} aoConfirmar={vi.fn()} aoCancelar={vi.fn()} {...parcial} />,
  );
}

describe('caixa de confirmação da consulta de multas (dentro do cartão, não é modal)', () => {
  it('textos exatos: título, frase, confirmar e cancelar', () => {
    const html = renderizar();
    expect(html).toContain('Consultar multas desta locação?');
    expect(html).toContain('As multas encontradas no período serão lançadas nesta locação como cobranças extras.');
    expect(html).toContain('Consultar e lançar');
    expect(html).toContain('Cancelar');
    expect(html).toContain(M.confirmarTitulo);
    expect(html).toContain(M.confirmarTexto);
    expect(html).toContain(M.confirmarAcao);
    expect(html).toContain(M.cancelar);
  });

  it('é uma seção rotulada pelo título, com o título focável por script para receber o foco ao abrir', () => {
    const html = renderizar();
    expect(html).toContain('<section aria-labelledby="caixa-consulta-multas"');
    expect(html).toMatch(/<h3[^>]*id="caixa-consulta-multas"[^>]*>/);
    expect(html).toMatch(/<h3[^>]*tabindex="-1"[^>]*>/);
  });

  it('com a consulta disponível, o botão de confirmar está ligado', () => {
    const html = renderizar({ podeConfirmar: true });
    expect(html).toMatch(new RegExp(`<button(?![^>]*disabled="")[^>]*>(?:(?!</button>).)*${M.confirmarAcao}`));
  });

  it('sem consulta disponível, o botão de confirmar fica desabilitado e parece desabilitado', () => {
    const html = renderizar({ podeConfirmar: false });
    const botao = html.match(new RegExp(`<button[^>]*>(?:(?!</button>).)*${M.confirmarAcao}`))?.[0] ?? '';
    expect(botao).toContain('disabled=""');
    expect(botao).toContain('disabled:bg-desabilitado-fundo');
  });

  it('com a consulta em curso, a caixa fica marcada como ocupada e o cancelar desabilitado (não há o que cancelar)', () => {
    const html = renderizar({ consultando: true, podeConfirmar: false, podeCancelar: false });
    expect(html).toMatch(/<section[^>]*aria-busy="true"/);
    const cancelar = html.match(new RegExp(`<button[^>]*>(?:(?!</button>).)*${M.cancelar}`))?.[0] ?? '';
    expect(cancelar).toContain('disabled=""');
  });

  it('com a consulta em curso, a caixa diz "Consultando multas…" dentro de um output; fora dela, não diz', () => {
    const emCurso = renderizar({ consultando: true, podeConfirmar: false, podeCancelar: false });
    expect(emCurso).toMatch(new RegExp(`<output[^>]*>${M.consultando}</output>`));
    const parada = renderizar({ consultando: false });
    expect(parada).not.toContain(M.consultando);
  });

  it('antes de confirmar, o cancelar fica ligado (a pessoa pode sair da caixa)', () => {
    const html = renderizar({ podeCancelar: true });
    expect(html).toMatch(/<section[^>]*aria-busy="false"/);
    const cancelar = html.match(new RegExp(`<button[^>]*>(?:(?!</button>).)*${M.cancelar}`))?.[0] ?? '';
    expect(cancelar).not.toContain('disabled=""');
  });
});
