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

describe('CartoesResumoPagamentos: vencimento na linha das faturas (redesign, contrato pagamento v12)', () => {
  /** Resumo com pendência e o vencimento que o servidor manda; o teste troca só os dois campos. */
  function comVencimento(dias: number | null | undefined, data: string | null | undefined): ResumoMeusPagamentos {
    return { ...RESUMO, proximoVencimento: '2026-12-12', proximoVencimentoStr: data, diasParaProximoVencimento: dias };
  }

  function linhaDasFaturas(resumo: ResumoMeusPagamentos): string {
    const html = renderToStaticMarkup(<CartoesResumoPagamentos resumo={resumo} aoPagarPendencias={vi.fn()} />);
    return html.match(/<p class="text-apoio-leitura text-sobre-preto-secundario">([^<]*)<\/p>/)?.[1] ?? '';
  }

  it('0 dias: "Vence hoje, <data>." depois da primeira frase, na mesma linha', () => {
    expect(linhaDasFaturas(comVencimento(0, '12/12/2026'))).toBe('1 fatura aguardando regularização. Vence hoje, 12/12/2026.');
  });

  it('1 dia: "Vence amanhã, <data>."', () => {
    expect(linhaDasFaturas(comVencimento(1, '12/12/2026'))).toBe('1 fatura aguardando regularização. Vence amanhã, 12/12/2026.');
  });

  it('N dias (maior que 1): "Vence em N dias, <data>."', () => {
    expect(linhaDasFaturas(comVencimento(5, '17/12/2026'))).toBe(
      '1 fatura aguardando regularização. Vence em 5 dias, 17/12/2026.',
    );
  });

  it('2 dias (fronteira do "N dias"): "Vence em 2 dias, <data>."', () => {
    expect(linhaDasFaturas(comVencimento(2, '13/12/2026'))).toBe(
      '1 fatura aguardando regularização. Vence em 2 dias, 13/12/2026.',
    );
  });

  it('-2 dias (fronteira do "há N dias"): "Venceu há 2 dias, <data>."', () => {
    expect(linhaDasFaturas(comVencimento(-2, '09/12/2026'))).toBe(
      '1 fatura aguardando regularização. Venceu há 2 dias, 09/12/2026.',
    );
  });

  it('-1 (vencida ontem): "Venceu ontem, <data>."', () => {
    expect(linhaDasFaturas(comVencimento(-1, '10/12/2026'))).toBe(
      '1 fatura aguardando regularização. Venceu ontem, 10/12/2026.',
    );
  });

  it('N menor que -1: "Venceu há N dias, <data>." com N positivo', () => {
    expect(linhaDasFaturas(comVencimento(-3, '08/12/2026'))).toBe(
      '1 fatura aguardando regularização. Venceu há 3 dias, 08/12/2026.',
    );
  });

  it('sem os campos novos (API antiga): a linha fica só com a primeira frase', () => {
    expect(linhaDasFaturas(RESUMO)).toBe('1 fatura aguardando regularização.');
  });

  it('com os campos nulos: a linha fica só com a primeira frase', () => {
    expect(linhaDasFaturas(comVencimento(null, null))).toBe('1 fatura aguardando regularização.');
  });

  it('falta um dos dois campos: nada de vencimento (nem frase pela metade)', () => {
    expect(linhaDasFaturas(comVencimento(1, null))).toBe('1 fatura aguardando regularização.');
    expect(linhaDasFaturas(comVencimento(undefined, '12/12/2026'))).toBe('1 fatura aguardando regularização.');
    expect(linhaDasFaturas(comVencimento(null, '12/12/2026'))).toBe('1 fatura aguardando regularização.');
  });

  it('plural com vencimento: "3 faturas aguardando regularização. Vence amanhã, 12/12/2026."', () => {
    const html = renderToStaticMarkup(
      <CartoesResumoPagamentos
        resumo={{ ...comVencimento(1, '12/12/2026'), quantidadePendentes: 3 }}
        aoPagarPendencias={vi.fn()}
      />,
    );
    expect(html).toContain('3 faturas aguardando regularização. Vence amanhã, 12/12/2026.');
  });

  it('sem cobrança pendente, o vencimento não aparece mesmo com os campos preenchidos', () => {
    const html = renderToStaticMarkup(
      <CartoesResumoPagamentos
        resumo={{ ...comVencimento(1, '12/12/2026'), quantidadePendentes: 0, totalPendenteStr: 'R$ 0,00', totalPendente: 0 }}
        aoPagarPendencias={vi.fn()}
      />,
    );
    expect(html).not.toMatch(/Vence/);
    expect(html).toContain('Nenhuma cobrança pendente.');
  });
});
