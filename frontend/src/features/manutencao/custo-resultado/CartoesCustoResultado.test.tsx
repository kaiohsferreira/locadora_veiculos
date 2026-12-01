import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MENSAGEM_CUSTO_ERRO_ATUALIZAR,
  MENSAGEM_CUSTO_ERRO_CARTOES,
  MENSAGEM_CUSTO_TENTAR_NOVAMENTE,
} from '@/lib/mensagensCustoResultadoFrota';
import { MENSAGEM_CARREGANDO } from '@/lib/mensagens';
import { CartoesCustoResultado } from './CartoesCustoResultado';
import { RESULTADO_ADMIN, RESULTADO_GESTOR } from './fixturasCustoResultado';

function renderizar(props: Partial<Parameters<typeof CartoesCustoResultado>[0]> = {}): string {
  return renderToStaticMarkup(
    <CartoesCustoResultado
      dados={undefined}
      mensagemErro={null}
      atualizacaoFalhou={false}
      tentando={false}
      aoTentarNovamente={vi.fn()}
      {...props}
    />,
  );
}

describe('CartoesCustoResultado (estados)', () => {
  it('carregando: esqueletos em ocupado, com o texto para leitor de tela e nenhum valor', () => {
    const marcado = renderizar();
    expect(marcado).toContain('aria-busy="true"');
    expect(marcado).toContain(MENSAGEM_CARREGANDO);
    expect(marcado).not.toContain('R$');
    expect(marcado).not.toContain('Faturamento');
  });

  it('erro sem números: a mensagem, o título e o botão Tentar novamente, sem valores', () => {
    const marcado = renderizar({ mensagemErro: 'Não foi possível conectar ao servidor.' });
    expect(marcado).toContain(MENSAGEM_CUSTO_ERRO_CARTOES);
    expect(marcado).toContain('Não foi possível conectar ao servidor.');
    expect(marcado).toContain(MENSAGEM_CUSTO_TENTAR_NOVAMENTE);
    expect(marcado).not.toContain('R$');
  });

  it('administrador: os quatro cartões com os valores do servidor, e o selo de variação', () => {
    const marcado = renderizar({ dados: RESULTADO_ADMIN });
    expect(marcado).toContain('R$ 1.842.650,00');
    expect(marcado).toContain('R$ 1.146,16');
    expect(marcado).toContain('R$ 142.800,00');
    expect(marcado).toContain('+14,2%');
    expect(marcado).toContain('7,8% da receita');
    expect(marcado).toContain('veículos (2,8% da frota total)');
    expect(marcado).toContain('Tempo médio na oficina:');
    expect(marcado).toContain('3,4 dias');
  });

  it('gestor de frota: sem faturamento nem ticket, e sem o percentual da receita', () => {
    const marcado = renderizar({ dados: RESULTADO_GESTOR });
    expect(marcado).not.toContain('Faturamento');
    expect(marcado).not.toContain('Ticket Médio');
    expect(marcado).not.toContain('da receita');
    expect(marcado).toContain('Custo Manutenção Frota');
    expect(marcado).toContain('Imobilização em Oficina');
  });

  it('atualização que falhou: o TEXTO do aviso aparece e os números continuam na tela', () => {
    const marcado = renderizar({ dados: RESULTADO_ADMIN, atualizacaoFalhou: true });
    expect(marcado).toContain(MENSAGEM_CUSTO_ERRO_ATUALIZAR);
    expect(marcado).toContain('role="alert"');
    expect(marcado).toContain('R$ 1.842.650,00');
  });

  it('abaixo de xl os blocos de unidades ficam um embaixo do outro; lado a lado a partir de xl; palavra não quebra', () => {
    const marcado = renderizar({ dados: RESULTADO_ADMIN });
    const pilha = /<div class="mt-4 flex min-w-0 flex-col[^"]*">/.exec(marcado);
    expect(pilha).not.toBeNull();
    expect(pilha?.[0]).toContain('xl:flex-row');
    expect(marcado).not.toContain('break-words');
    const blocos = marcado.match(/<div class="min-w-0 rounded [^"]*">/g) ?? [];
    expect(blocos).toHaveLength(2);
    for (const bloco of blocos) expect(bloco).toContain('xl:flex-1');
  });

  it('a faixa de baixo é uma linha só (sem flex-wrap), com os dois lados encolhendo e o ponto no meio', () => {
    const marcado = renderizar({ dados: RESULTADO_ADMIN });
    const faixas = marcado.match(/<div class="[^"]*bg-steel-fundo\/60[^"]*">/g) ?? [];
    expect(faixas.length).toBeGreaterThan(0);
    for (const faixa of faixas) {
      expect(faixa).toContain('items-center justify-between');
      expect(faixa).not.toContain('flex-wrap');
      expect(faixa).toContain('min-w-0');
    }
  });

  it('o selo da variação e o texto do "vs." ficam numa linha só, e o texto quebra por dentro', () => {
    const marcado = renderizar({ dados: RESULTADO_ADMIN });
    expect(marcado).toMatch(/<div class="mt-3 flex min-w-0 items-center gap-2">/);
    expect(marcado).not.toMatch(/<div class="mt-3 flex[^"]*flex-wrap/);
    expect(marcado).toMatch(/<span class="inline-flex shrink-0 items-center[^"]*">[\s\S]*?\+14,2%<\/span><span class="min-w-0 text-apoio/);
  });

  it('sem atualização que falhou, o texto do aviso não aparece', () => {
    expect(renderizar({ dados: RESULTADO_ADMIN })).not.toContain(MENSAGEM_CUSTO_ERRO_ATUALIZAR);
  });

  it('um veículo em oficina diz "veículo" no singular', () => {
    const marcado = renderizar({
      dados: { ...RESULTADO_ADMIN, veiculosEmManutencao: 1, percentualFrotaEmManutencao: 16.7 },
    });
    expect(marcado).toContain('veículo (16,7% da frota total)');
    expect(marcado).not.toContain('1 veículos');
  });

  it('com faturamento zero (percentual nulo) o selo mostra o traço: "— da receita"', () => {
    const marcado = renderizar({ dados: { ...RESULTADO_ADMIN, percentualCustoSobreFaturamento: null } });
    expect(marcado).toContain('— da receita');
    expect(marcado).not.toContain('7,8% da receita');
  });

  it('a comparação do faturamento usa as datas prontas do servidor', () => {
    const marcado = renderizar({ dados: RESULTADO_ADMIN });
    expect(marcado).toContain('vs. 02/10/2026 a 31/10/2026 (R$ 1.613.500,00)');
  });

  it('vazamento: com valoresVisiveis falso, mesmo com valores preenchidos, nada de faturamento, ticket, composição ou Locações', () => {
    const marcado = renderizar({ dados: { ...RESULTADO_ADMIN, valoresVisiveis: false } });
    expect(marcado).not.toContain('R$ 1.842.650');
    expect(marcado).not.toContain('R$ 1.146,16');
    expect(marcado).not.toContain('Faturamento');
    expect(marcado).not.toContain('Ticket Médio');
    expect(marcado).not.toContain('Locações:');
    expect(marcado).not.toContain('vs. 02/10/2026');
    expect(marcado).toContain('R$ 142.800,00');
    expect(marcado).toContain('R$ 81.300,00');
    expect(marcado).toContain('R$ 61.500,00');
  });

  it('nulos com valoresVisiveis verdadeiro: traço nos valores e nada quebra', () => {
    const marcado = renderizar({
      dados: {
        ...RESULTADO_ADMIN,
        faturamentoStr: '',
        ticketMedioLocacaoStr: '',
        quantidadeLocacoesFaturadas: null,
        variacaoFaturamentoPercentual: null,
        faturamentoAnteriorStr: '',
        percentualCustoSobreFaturamento: null,
        tempoMedioOficinaDias: null,
        tempoMedioOficinaStr: '',
      },
    });
    expect(marcado).toContain('>—<');
    expect(marcado).toContain('Tempo médio na oficina:');
    expect(marcado).not.toContain('R$ 1.842.650');
  });
});
