import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { CabecalhoManutencao } from './CabecalhoManutencao';

function renderizar(): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <CabecalhoManutencao aoAbrirOrdem={vi.fn()} />
    </MemoryRouter>,
  );
}

describe('CabecalhoManutencao', () => {
  const marcado = renderizar();

  it('tem o título em frase (h1), a descrição sem os termos cortados e o botão Abrir ordem', () => {
    expect(marcado).toMatch(/<h1[^>]*>Manutenção da frota<\/h1>/);
    expect(marcado).toContain('Alertas de revisão por quilometragem e controle das ordens de manutenção da frota.');
    expect(marcado).toContain('Abrir ordem');
    expect(marcado).not.toContain('preditivos');
    expect(marcado).not.toContain('Exportar Relatório');
    expect(marcado).not.toContain('Agendar manutenção');
  });

  it('não tem trilha nem sobretítulo (o protótipo não tem)', () => {
    expect(marcado).not.toContain('Trilha de navegação');
    expect(marcado).not.toContain('Operação');
  });

  it('o link "Custos e resultado" leva à tela 10 (L12), ao lado de Abrir ordem', () => {
    expect(marcado).toMatch(/<a [^>]*href="\/back-office\/manutencao\/custos-e-resultado"[^>]*>[\s\S]*Custos e resultado/);
    expect(marcado.indexOf('Custos e resultado')).toBeLessThan(marcado.indexOf('Abrir ordem'));
  });
});
