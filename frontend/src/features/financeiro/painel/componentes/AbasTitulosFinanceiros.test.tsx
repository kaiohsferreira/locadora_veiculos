import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AbasTitulosFinanceiras } from './AbasTitulosFinanceiros';

const CONTADORES = { quantidadeTodos: 166, quantidadeEmAtraso: 24, quantidadeVenceHoje: 18 };

describe('AbasTitulosFinanceiras', () => {
  it('mostra as quatro abas do desenho, com contador nas três primeiras', () => {
    const marcado = renderToStaticMarkup(
      <AbasTitulosFinanceiras abaAtual="TODOS" contadores={CONTADORES} aoMudarAba={() => undefined} />,
    );

    expect(marcado).toContain('Todos os títulos (166)');
    expect(marcado).toContain('Em atraso (24)');
    expect(marcado).toContain('A vencer hoje (18)');
    expect(marcado).toContain('Pagos recentemente');
    expect(marcado).not.toContain('Pagos recentemente (');
  });

  it('marca só a aba atual como pressionada', () => {
    const marcado = renderToStaticMarkup(
      <AbasTitulosFinanceiras abaAtual="EM_ATRASO" contadores={CONTADORES} aoMudarAba={() => undefined} />,
    );

    expect(marcado.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(marcado).toMatch(/aria-pressed="true"[^>]*>Em atraso \(24\)<\/button>/);
  });

  it('o grupo das abas tem legenda acessível "Filtrar títulos" e os botões seguem o estilo de aba do sistema', () => {
    const marcado = renderToStaticMarkup(
      <AbasTitulosFinanceiras abaAtual="TODOS" contadores={CONTADORES} aoMudarAba={() => undefined} />,
    );

    expect(marcado).toContain('Filtrar títulos');
    expect(marcado).toContain('aria-pressed:border-preto');
    expect(marcado).toContain('min-h-12');
  });

  it('sem contadores (carregando), mostra só os rótulos', () => {
    const marcado = renderToStaticMarkup(
      <AbasTitulosFinanceiras abaAtual="TODOS" contadores={undefined} aoMudarAba={() => undefined} />,
    );

    expect(marcado).toContain('Todos os títulos</button>');
    expect(marcado).toContain('Em atraso</button>');
    expect(marcado).not.toContain('(166)');
  });
});
