import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ResumoDoDia } from './ResumoDoDia';
import type { ResumoPainelReservas } from './regrasPainelReservas';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const RESUMO: ResumoPainelReservas = {
  retiradasTotal: 2,
  entregues: 1,
  pendentes: 1,
  devolucoesTotal: 3,
  devolucoesComAtraso: 1,
  devolucoesConcluidas: 0,
  vistoriasPendentes: 1,
  taxaOcupacaoTexto: '50,0%',
  veiculosLocados: 1,
  totalVeiculos: 2,
};

function resumo(listasCortadas?: boolean): string {
  return renderToStaticMarkup(<ResumoDoDia resumo={RESUMO} dataStr="30/11/2026" listasCortadas={listasCortadas} />);
}

describe('ResumoDoDia (protótipo BoReservas): frase do dia com os números em negrito', () => {
  it('mostra a frase, a ocupação e o atraso quando a lista não é cortada', () => {
    const marcado = resumo(false);
    expect(marcado).toContain('2 retiradas</b>');
    expect(marcado).toContain('3 devoluções</b>');
    expect(marcado).toContain('1 vistoria</b>');
    expect(marcado).toContain('1 devolução com atraso.</b>');
    expect(marcado).toContain('Ocupação da frota: 50,0% (1 de 2 veículos locados).');
  });

  it('com a lista cortada, a frase sai sem o atraso (a contagem não é exata)', () => {
    const marcado = resumo(true);
    expect(marcado).not.toContain('com atraso');
    expect(marcado).toContain('3 devoluções</b>');
  });

  it('o atraso usa a cor de erro e as vistorias, a de pendente', () => {
    const marcado = resumo(false);
    expect(marcado).toContain('text-erro');
    expect(marcado).toContain('text-situacao-pendente-texto');
  });
});
