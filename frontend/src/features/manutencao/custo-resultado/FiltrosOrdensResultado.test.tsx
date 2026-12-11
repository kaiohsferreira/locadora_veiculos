import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MENSAGEM_CUSTO_TIPO_CORRETIVAS, MENSAGEM_CUSTO_TIPO_PREVENTIVAS } from '@/lib/mensagensCustoResultadoFrota';
import { MENSAGEM_MANUTENCAO_TIPO_TODAS } from '@/lib/mensagens';
import type { ContagemOrdensPorTipo } from '@/features/manutencao/hooks/useContagemOrdensPorTipo';
import { FiltrosOrdensResultado } from './FiltrosOrdensResultado';

const SEM_CONTAGEM: ContagemOrdensPorTipo = { todas: null, preventivas: null, corretivas: null };
const CONTAGEM: ContagemOrdensPorTipo = { todas: 1234, preventivas: 1000, corretivas: 234 };

function renderizar(
  tipo: 'PREVENTIVA' | 'CORRETIVA' | '',
  busca = '',
  contagens: ContagemOrdensPorTipo = SEM_CONTAGEM,
): string {
  return renderToStaticMarkup(
    <FiltrosOrdensResultado
      busca={busca}
      aoMudarBusca={vi.fn()}
      tipo={tipo}
      aoMudarTipo={vi.fn()}
      contagens={contagens}
    />,
  );
}

/** Marca de um chip (botão do grupo): o aria-pressed do botão cujo rótulo, com ou sem o número, está no texto. */
function chip(marcado: string, rotulo: string): string | null {
  const achado = new RegExp(`<button[^>]*aria-pressed="(true|false)"[^>]*><span>${rotulo}(?: \\([^)]*\\))?</span>`).exec(marcado);
  return achado ? achado[1] : null;
}

/** Texto visível completo de um chip (rótulo mais número, quando há). */
function textoDoChip(marcado: string, rotulo: string): string | null {
  const achado = new RegExp(`<button[^>]*aria-pressed="(?:true|false)"[^>]*><span>(${rotulo}(?: \\([^)]*\\))?)</span>`).exec(marcado);
  return achado ? achado[1] : null;
}

describe('FiltrosOrdensResultado', () => {
  it('os três chips são Todas, Preventivas e Corretivas, sem Sinistros nem Garantia', () => {
    const marcado = renderizar('');
    expect(chip(marcado, MENSAGEM_MANUTENCAO_TIPO_TODAS)).toBe('true');
    expect(chip(marcado, MENSAGEM_CUSTO_TIPO_PREVENTIVAS)).toBe('false');
    expect(chip(marcado, MENSAGEM_CUSTO_TIPO_CORRETIVAS)).toBe('false');
    expect(marcado).not.toContain('Sinistros');
    expect(marcado).not.toContain('Garantia');
  });

  it('o chip do tipo escolhido fica pressionado, e só ele', () => {
    const marcado = renderizar('CORRETIVA');
    expect(chip(marcado, MENSAGEM_CUSTO_TIPO_CORRETIVAS)).toBe('true');
    expect(chip(marcado, MENSAGEM_MANUTENCAO_TIPO_TODAS)).toBe('false');
  });

  it('a busca mostra o valor digitado e o nome acessível', () => {
    const marcado = renderizar('', 'bra2e19');
    expect(marcado).toContain('value="bra2e19"');
    expect(marcado).toContain('Buscar por placa, OS ou modelo');
  });

  it('com as contagens, cada chip mostra o número entre parênteses, com milhar em pt-BR', () => {
    const marcado = renderizar('', '', CONTAGEM);
    expect(textoDoChip(marcado, MENSAGEM_MANUTENCAO_TIPO_TODAS)).toBe('Todas (1.234)');
    expect(textoDoChip(marcado, MENSAGEM_CUSTO_TIPO_PREVENTIVAS)).toBe('Preventivas (1.000)');
    expect(textoDoChip(marcado, MENSAGEM_CUSTO_TIPO_CORRETIVAS)).toBe('Corretivas (234)');
  });

  it('zero é um número: "Corretivas (0)"', () => {
    const marcado = renderizar('', '', { todas: 0, preventivas: 0, corretivas: 0 });
    expect(textoDoChip(marcado, MENSAGEM_CUSTO_TIPO_CORRETIVAS)).toBe('Corretivas (0)');
  });

  it('sem contagem, cada chip mostra só o rótulo, e nunca "undefined", "NaN" nem "()"', () => {
    const marcado = renderizar('');
    expect(textoDoChip(marcado, MENSAGEM_MANUTENCAO_TIPO_TODAS)).toBe(MENSAGEM_MANUTENCAO_TIPO_TODAS);
    expect(textoDoChip(marcado, MENSAGEM_CUSTO_TIPO_PREVENTIVAS)).toBe(MENSAGEM_CUSTO_TIPO_PREVENTIVAS);
    expect(marcado).not.toContain('undefined');
    expect(marcado).not.toContain('NaN');
    expect(marcado).not.toContain('()');
  });

  it('"Todas" só mostra número quando a contagem existe; o outro chip mostra o seu', () => {
    const marcado = renderizar('', '', { todas: null, preventivas: 2, corretivas: null });
    expect(textoDoChip(marcado, MENSAGEM_MANUTENCAO_TIPO_TODAS)).toBe(MENSAGEM_MANUTENCAO_TIPO_TODAS);
    expect(textoDoChip(marcado, MENSAGEM_CUSTO_TIPO_PREVENTIVAS)).toBe('Preventivas (2)');
    expect(textoDoChip(marcado, MENSAGEM_CUSTO_TIPO_CORRETIVAS)).toBe(MENSAGEM_CUSTO_TIPO_CORRETIVAS);
  });

  it('o rótulo com o número sai num único texto, dentro do mesmo botão (o número não fica solto)', () => {
    const marcado = renderizar('', '', CONTAGEM);
    const botoes = marcado.match(/<button[^>]*aria-pressed[^>]*>[\s\S]*?<\/button>/g) ?? [];
    expect(botoes).toHaveLength(3);
    expect(botoes[1]).toContain('<span>Preventivas (1.000)</span>');
  });
});
