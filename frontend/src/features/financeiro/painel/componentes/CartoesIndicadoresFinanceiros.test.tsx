import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { RespostaIndicadoresFinanceiros } from '@/types/painelFinanceiro';
import { CartoesIndicadoresFinanceiros } from './CartoesIndicadoresFinanceiros';

const INDICADORES: RespostaIndicadoresFinanceiros = {
  de: '2026-11-01',
  ate: '2026-11-30',
  deStr: '01/11/2026',
  ateStr: '30/11/2026',
  recebidoValor: 3842.65,
  recebidoStr: 'R$ 3.842,65',
  quantidadeRecebido: 2,
  aReceberValor: 1194.2,
  aReceberStr: 'R$ 1.194,20',
  quantidadeAReceber: 142,
  emAtrasoValor: 186.45,
  emAtrasoStr: 'R$ 186,45',
  quantidadeEmAtraso: 24,
  ticketMedioValor: 1485,
  ticketMedioStr: 'R$ 1.485,00',
  quantidadeTicket: 3,
};

function renderizar(parcial: Partial<Parameters<typeof CartoesIndicadoresFinanceiros>[0]>): string {
  return renderToStaticMarkup(
    <CartoesIndicadoresFinanceiros
      indicadores={INDICADORES}
      carregando={false}
      erro={false}
      mensagemErro={null}
      tentando={false}
      aoTentarNovamente={() => undefined}
      {...parcial}
    />,
  );
}

describe('CartoesIndicadoresFinanceiros: com dados', () => {
  it('mostra os quatro títulos, os valores do servidor e as linhas de baixo', () => {
    const marcado = renderizar({});

    for (const texto of [
      'Recebido no mês',
      'R$ 3.842,65',
      '2 pagamentos recebidos',
      'A receber no mês',
      'R$ 1.194,20',
      '142 títulos',
      'Em atraso',
      'R$ 186,45',
      '24 títulos vencidos',
      'Ticket médio',
      'R$ 1.485,00',
      'por cobrança paga',
    ]) {
      expect(marcado).toContain(texto);
    }
  });

  it('a faixa do mês é uma imagem com a descrição em percentuais, e os quatro números vêm do servidor', () => {
    const marcado = renderizar({});

    expect(marcado).toMatch(/role="img" aria-label="Do total cobrado no mês, \d+% já foi recebido, \d+% ainda vai vencer e \d+% está em atraso\."/);
    expect(marcado).toContain('aria-label="Resumo do mês"');
  });

  it('a ordem dos indicadores segue o protótipo: Em atraso, A receber no mês, Recebido no mês e Ticket médio', () => {
    const marcado = renderizar({});
    const posicoes = ['Em atraso', 'A receber no mês', 'Recebido no mês', 'Ticket médio'].map((rotulo) => marcado.indexOf(`>${rotulo}</`));

    expect(posicoes.every((posicao) => posicao > -1)).toBe(true);
    for (let i = 1; i < posicoes.length; i += 1) expect(posicoes[i]).toBeGreaterThan(posicoes[i - 1]);
  });

  it('a linha de A receber traz o número de títulos e as outras linhas trazem o texto de apoio', () => {
    const marcado = renderizar({});

    expect(marcado).toContain('142 títulos');
    expect(marcado).toContain('2 pagamentos recebidos');
    expect(marcado).toContain('por cobrança paga');
  });

  it('o link "Ver quem cobrar" leva à tabela de títulos (âncora #titulos)', () => {
    const marcado = renderizar({});

    expect(marcado).toContain('href="#titulos"');
    expect(marcado).toContain('Ver quem cobrar');
  });

  it('usa o singular quando só há um título em atraso', () => {
    const marcado = renderizar({ indicadores: { ...INDICADORES, quantidadeEmAtraso: 1 } });

    expect(marcado).toContain('1 título vencido');
    expect(marcado).not.toContain('1 títulos');
  });

  it('só o número de em atraso leva o vermelho de alerta (erro-texto); os outros ficam em preto', () => {
    const marcado = renderizar({});

    expect(marcado).toMatch(/text-erro[^>]*>R\$ 186,45</);
    expect(marcado).toMatch(/text-preto[^>]*>R\$ 3\.842,65</);
  });

  it('não mostra o estado de carregamento quando há dados', () => {
    const marcado = renderizar({});

    expect(marcado).not.toContain('Carregando...');
    expect(marcado).not.toContain('animate-pulse');
  });
});

describe('CartoesIndicadoresFinanceiros: carregando', () => {
  it('mostra esqueletos e o texto de carregamento para leitor de tela, sem valores', () => {
    const marcado = renderizar({ indicadores: undefined, carregando: true });

    expect(marcado).toContain('Carregando...');
    expect(marcado).toContain('animate-pulse');
    expect(marcado).toContain('aria-busy="true"');
    expect(marcado).not.toContain('R$');
  });
});

describe('CartoesIndicadoresFinanceiros: erro', () => {
  it('mostra o erro com a mensagem recebida e o botão de tentar de novo', () => {
    const marcado = renderizar({
      indicadores: undefined,
      erro: true,
      mensagemErro: 'Não foi possível carregar as informações.',
    });

    expect(marcado).toContain('role="alert"');
    expect(marcado).toContain('Tentar novamente');
    expect(marcado).not.toContain('Recebido no mês');
  });
});
