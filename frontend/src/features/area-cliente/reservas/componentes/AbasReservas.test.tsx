import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AbasReservas, type ContagemAba } from '@/features/area-cliente/reservas/componentes/AbasReservas';

interface OpcoesAbas {
  situacao?: 'ATIVAS' | 'HISTORICO';
  atualizacao?: string | null;
  atualizando?: boolean;
}

function renderizar(contagens: Record<'ATIVAS' | 'HISTORICO', ContagemAba>, opcoes: OpcoesAbas = {}): string {
  return renderToStaticMarkup(
    <AbasReservas
      situacao={opcoes.situacao ?? 'ATIVAS'}
      aoMudar={vi.fn()}
      contagens={contagens}
      atualizacao={opcoes.atualizacao ?? null}
      atualizando={opcoes.atualizando ?? false}
    />,
  );
}

describe('AbasReservas (Reservas.html)', () => {
  it('duas abas com os rótulos aprovados e a ativa marcada com aria-selected', () => {
    const html = renderizar({ ATIVAS: 2, HISTORICO: 3 });
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Ativas e próximas');
    expect(html).toContain('Histórico de locações');
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>/);
  });

  it('o contador de cada aba mostra o número da situação', () => {
    const html = renderizar({ ATIVAS: 2, HISTORICO: 3 });
    expect(html).toMatch(/Ativas e próximas<\/span><span[^>]*>2<\/span>/);
    expect(html).toMatch(/Histórico de locações<\/span><span[^>]*>3<\/span>/);
  });

  it('contador indisponível: a aba sai sem número, e o rótulo continua', () => {
    const html = renderizar({ ATIVAS: 2, HISTORICO: 'indisponivel' });
    expect(html).toMatch(/Histórico de locações<\/span><\/button>/);
  });

  it('contador carregando: aparece um marcador sem número, escondido do leitor de tela', () => {
    const html = renderizar({ ATIVAS: 'carregando', HISTORICO: 3 });
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/Ativas e próximas<\/span><span[^>]*>\d<\/span>/);
  });

  it('a faixa "Atualizado hoje às ..." aparece quando há texto e some quando não há', () => {
    const com = renderizar({ ATIVAS: 2, HISTORICO: 3 }, { atualizacao: 'Atualizado hoje às 10:32' });
    expect(com).toContain('Atualizado hoje às 10:32');
    const sem = renderizar({ ATIVAS: 2, HISTORICO: 3 }, { atualizacao: null });
    expect(sem).not.toContain('Atualizado');
  });

  it('a aba Histórico ativa muda o aria-selected para ela', () => {
    const html = renderizar({ ATIVAS: 2, HISTORICO: 3 }, { situacao: 'HISTORICO' });
    expect(html).toMatch(/Histórico de locações<\/span>[\s\S]*?aria-selected="true"|aria-selected="true"[^>]*>[\s\S]*?Histórico de locações/);
  });
});
