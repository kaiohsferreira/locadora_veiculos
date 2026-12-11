import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_FROTA_ERRO_RESUMO, MENSAGEM_FROTA_TENTAR_NOVAMENTE } from '@/lib/mensagens';
import { AvisoResumoFrota } from './AvisoResumoFrota';

function renderizar(carregando = false): string {
  return renderToStaticMarkup(<AvisoResumoFrota carregando={carregando} aoTentarNovamente={vi.fn()} />);
}

describe('AvisoResumoFrota', () => {
  it('mostra a mensagem de erro do resumo e o botão Tentar novamente', () => {
    const html = renderizar();
    expect(html).toContain(MENSAGEM_FROTA_ERRO_RESUMO);
    expect(html).toContain(MENSAGEM_FROTA_TENTAR_NOVAMENTE);
  });

  it('o botão Tentar novamente é de tamanho médio (44 px, min-h-11), como o .bs do desenho', () => {
    const html = renderizar();
    expect(html).toMatch(new RegExp(`<button[^>]*min-h-11[^>]*>(?:(?!</button>)[\\s\\S])*${MENSAGEM_FROTA_TENTAR_NOVAMENTE}`));
  });
});
