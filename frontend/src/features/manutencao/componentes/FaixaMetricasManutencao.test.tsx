import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_MANUTENCAO_ERRO_RESUMO, MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO } from '@/lib/mensagens';
import { FaixaMetricasManutencao, type FaixaMetricasManutencaoProps } from './FaixaMetricasManutencao';

function renderizar(parcial: Partial<FaixaMetricasManutencaoProps> = {}): string {
  return renderToStaticMarkup(
    <FaixaMetricasManutencao
      carregando={false}
      erro={true}
      tentando={false}
      resumo={undefined}
      aoTentarNovamente={vi.fn()}
      {...parcial}
    />,
  );
}

describe('FaixaMetricasManutencao: erro do resumo', () => {
  it('mostra a mensagem de erro e o botão Tentar novamente no lugar dos valores', () => {
    const html = renderizar();
    expect(html).toContain(MENSAGEM_MANUTENCAO_ERRO_RESUMO);
    expect(html).toContain(MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO);
  });

  it('o botão Tentar novamente é de tamanho médio (44 px, min-h-11), como o .bs do desenho', () => {
    const html = renderizar();
    expect(html).toMatch(
      new RegExp(`<button[^>]*min-h-11[^>]*>(?:(?!</button>)[\\s\\S])*${MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO}`),
    );
  });
});
