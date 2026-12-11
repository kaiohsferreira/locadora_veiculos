import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ResumoMeusPagamentos } from '@/types/pagamentos';
import { CartoesResumoPagamentos } from './CartoesResumoPagamentos';

const RESUMO: ResumoMeusPagamentos = {
  anoExercicio: 2026,
  totalLiquidadoAno: 4763.85,
  totalLiquidadoAnoStr: 'R$ 4.763,85',
  quantidadeQuitadasAno: 4,
  totalPendente: 395.6,
  totalPendenteStr: 'R$ 395,60',
  quantidadePendentes: 1,
  quantidadeAbaPendentes: 1,
  quantidadeAbaPagos: 4,
};

/** Botões de pagar que vieram desligados (com disabled). Com pendente, nenhum pode vir assim. */
function botoesDePagarDesligados(html: string): string[] {
  const botoes = html.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? [];
  return botoes.filter((botao) => /Pagar/.test(botao) && /\sdisabled[\s=>]/.test(botao));
}

function botaoPagarFatura(html: string): string {
  return (html.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? []).find((b) => b.includes('Pagar fatura')) ?? '';
}

describe('CartoesResumoPagamentos (tela 30)', () => {
  it('mostra o bloco preto com a pendência e o bloco branco com o liquidado, com os valores do servidor', () => {
    const html = renderToStaticMarkup(<CartoesResumoPagamentos resumo={RESUMO} aoPagarPendencias={vi.fn()} />);
    expect(html).toContain('Você possui 1 cobrança pendente.');
    expect(html).toContain('R$ 395,60');
    expect(html).toContain('1 fatura aguardando regularização.');
    expect(html).toContain('Total liquidado no ano');
    expect(html).toContain('R$ 4.763,85');
    expect(html).toContain('4 cobranças quitadas, exercício 2026');
    expect(html).not.toContain('Forma Padrão');
  });

  it('o botão "Pagar fatura" traz o total e vem ligado, sem aviso de indisponível', () => {
    const html = renderToStaticMarkup(<CartoesResumoPagamentos resumo={RESUMO} aoPagarPendencias={vi.fn()} />);
    expect(botaoPagarFatura(html)).toContain('Pagar fatura R$ 395,60');
    expect(html).not.toContain('Pagamento online disponível em breve.');
    expect(botoesDePagarDesligados(html)).toEqual([]);
  });

  it('o botão "Pagar fatura" vem sem disabled e sem aria-disabled', () => {
    const html = renderToStaticMarkup(<CartoesResumoPagamentos resumo={RESUMO} aoPagarPendencias={vi.fn()} />);
    const botao = botaoPagarFatura(html);
    expect(botao).toMatch(/<button[^>]*type="button"/);
    expect(botao).not.toMatch(/\sdisabled[\s=>]/);
    expect(botao).not.toMatch(/aria-disabled/);
    expect(botao).not.toMatch(/aria-busy/);
  });

  it('enquanto a cobrança é buscada, o botão fica bloqueado e marcado como ocupado', () => {
    const html = renderToStaticMarkup(
      <CartoesResumoPagamentos resumo={RESUMO} aoPagarPendencias={vi.fn()} buscando />,
    );
    const botao = botaoPagarFatura(html);
    expect(botao).toMatch(/\sdisabled[\s=>]/);
    expect(botao).toContain('aria-busy="true"');
  });

  it('com zero pendente: valor zerado, a frase de nenhuma cobrança, sem botão', () => {
    const html = renderToStaticMarkup(
      <CartoesResumoPagamentos
        resumo={{ ...RESUMO, quantidadePendentes: 0, totalPendenteStr: 'R$ 0,00', totalPendente: 0 }}
        aoPagarPendencias={vi.fn()}
      />,
    );
    expect(html).toContain('R$ 0,00');
    expect(html).toContain('Nenhuma cobrança pendente.');
    expect(html).not.toContain('Você possui');
    expect(html).not.toContain('Pagar fatura');
  });

  it('com várias pendências: texto no plural', () => {
    const html = renderToStaticMarkup(
      <CartoesResumoPagamentos
        resumo={{ ...RESUMO, quantidadePendentes: 3, totalPendenteStr: 'R$ 900,00' }}
        aoPagarPendencias={vi.fn()}
      />,
    );
    expect(html).toContain('Você possui 3 cobranças pendentes.');
    expect(html).toContain('3 faturas aguardando regularização.');
  });

  it('com 1 cobrança quitada usa o singular', () => {
    const html = renderToStaticMarkup(
      <CartoesResumoPagamentos resumo={{ ...RESUMO, quantidadeQuitadasAno: 1 }} aoPagarPendencias={vi.fn()} />,
    );
    expect(html).toContain('1 cobrança quitada, exercício 2026');
    expect(html).not.toContain('1 cobranças');
  });

  it('carregando: esqueleto, sem valores', () => {
    const html = renderToStaticMarkup(<CartoesResumoPagamentos resumo={null} aoPagarPendencias={vi.fn()} />);
    expect(html).toContain('animate-pulse');
    expect(html).not.toContain('R$');
  });
});
