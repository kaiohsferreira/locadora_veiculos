import { describe, expect, it } from 'vitest';
import type { RespostaVisaoGeral } from '@/types/painel';
import { CAMINHOS } from '@/routes/caminhos';
import { montarBlocosResumo, montarFraseFrota, montarNotaValores, percentualSemSinal, type TrechoFrase } from './frases';

const RESPOSTA: RespostaVisaoGeral = {
  periodo: 'TRINTA_DIAS',
  periodoInicioStr: '11/11/2026',
  periodoFimStr: '10/12/2026',
  primeiroAcesso: false,
  valoresVisiveis: true,
  receitaPeriodo: 184320,
  receitaPeriodoStr: 'R$ 184.320,00',
  variacaoReceitaPercentual: 8.2,
  aReceber: 42750,
  aReceberStr: 'R$ 42.750,00',
  quantidadeCobrancasEmAberto: 17,
  emAtraso: 6480,
  emAtrasoStr: 'R$ 6.480,00',
  quantidadeCobrancasVencidas: 3,
  taxaOcupacaoPercentual: 68.5,
  veiculosLocados: 137,
  totalVeiculos: 200,
  locacoesAtivas: 137,
  devolucoesPrevistasHoje: 6,
  frotaPorSituacao: [],
};

/** Texto corrido do bloco, sem a marcação de negrito (como o leitor de tela lê). */
function textoDe(trechos: TrechoFrase[]): string {
  // O Intl põe espaço não separável (U+00A0) entre "R$" e o número: o regex \s o troca por espaço comum.
  return trechos.map((trecho) => trecho.texto).join('').replace(/\s/g, ' ');
}

function blocos(resposta: RespostaVisaoGeral, podeVerFinanceiro = true) {
  return montarBlocosResumo(resposta, { periodo: 'TRINTA_DIAS', podeVerFinanceiro });
}

describe('montarBlocosResumo: frases do resumo', () => {
  it('Hoje: devoluções e locações ativas em frase, com os números em negrito', () => {
    const hoje = blocos(RESPOSTA)[0];

    expect(hoje.titulo).toBe('Hoje');
    expect(textoDe(hoje.trechos)).toBe('6 devoluções previstas para hoje. 137 locações ativas.');
    expect(hoje.trechos.filter((trecho) => trecho.negrito).map((trecho) => trecho.texto)).toEqual(['6', '137']);
    expect(hoje.link).toEqual({ rotulo: 'Abrir locações', caminho: CAMINHOS.locacoes });
  });

  it('Hoje: singular quando é um só', () => {
    const hoje = blocos({ ...RESPOSTA, devolucoesPrevistasHoje: 1, locacoesAtivas: 1 })[0];

    expect(textoDe(hoje.trechos)).toBe('1 devolução prevista para hoje. 1 locação ativa.');
  });

  it('Cobranças: valor em atraso em vermelho, depois o valor a receber, com as quantidades', () => {
    const cobrancas = blocos(RESPOSTA)[1];

    expect(textoDe(cobrancas.trechos)).toBe(
      'R$ 6.480,00 em atraso, em 3 cobranças vencidas. R$ 42.750,00 a receber, em 17 cobranças em aberto.',
    );
    expect(cobrancas.trechos[0]).toMatchObject({ negrito: true, perigo: true });
    // Sem link: o destino financeiro já é o do bloco Receita (não se repete o mesmo link).
    expect(cobrancas.link).toBeNull();
  });

  it('Receita: valor do período e variação para cima ("acima do período anterior")', () => {
    const receita = blocos(RESPOSTA)[2];

    expect(textoDe(receita.trechos)).toBe(
      'Entraram R$ 184.320,00 nos últimos 30 dias, 8,2% acima do período anterior.',
    );
    expect(receita.link).toEqual({ rotulo: 'Abrir financeiro', caminho: CAMINHOS.financeiro });
  });

  it('Receita: variação para baixo sai como "abaixo do período anterior", sem sinal', () => {
    const receita = blocos({ ...RESPOSTA, variacaoReceitaPercentual: -3.5 })[2];

    expect(textoDe(receita.trechos)).toContain('3,5% abaixo do período anterior.');
  });

  it('Receita: variação zero ou ausente some da frase', () => {
    expect(textoDe(blocos({ ...RESPOSTA, variacaoReceitaPercentual: 0 })[2].trechos)).toBe(
      'Entraram R$ 184.320,00 nos últimos 30 dias.',
    );
    expect(textoDe(blocos({ ...RESPOSTA, variacaoReceitaPercentual: null })[2].trechos)).toBe(
      'Entraram R$ 184.320,00 nos últimos 30 dias.',
    );
  });

  it('Receita: o período da frase segue o período escolhido', () => {
    const receita = montarBlocosResumo(RESPOSTA, { periodo: 'MES_ATUAL', podeVerFinanceiro: true })[2];

    expect(textoDe(receita.trechos)).toContain('neste mês');
  });

  it('sem permissão do financeiro: os links de cobranças e de receita não aparecem', () => {
    const [, cobrancas, receita] = blocos(RESPOSTA, false);

    expect(cobrancas.link).toBeNull();
    expect(receita.link).toBeNull();
  });

  it('sem permissão de valores: as frases não têm valor em reais nem a restrição no meio', () => {
    const [, cobrancas, receita] = blocos({ ...RESPOSTA, valoresVisiveis: false });

    expect(textoDe(cobrancas.trechos)).toBe('3 cobranças vencidas e 17 cobranças em aberto.');
    expect(textoDe(receita.trechos)).toBe('O valor da receita do período não aparece neste perfil.');
    expect(textoDe(cobrancas.trechos) + textoDe(receita.trechos)).not.toContain('Disponível');
    expect(textoDe(cobrancas.trechos) + textoDe(receita.trechos)).not.toContain('R$');
  });

  it('com valores, não há nota; sem valores, a nota fica em linha própria', () => {
    expect(montarNotaValores(RESPOSTA)).toBeNull();
    expect(montarNotaValores({ ...RESPOSTA, valoresVisiveis: false })).toBe(
      'Valores disponíveis para Administrador e Financeiro.',
    );
  });
});

describe('montarFraseFrota', () => {
  it('"137 dos 200 veículos estão locados: 68,5% de ocupação."', () => {
    expect(textoDe(montarFraseFrota(RESPOSTA))).toBe('137 dos 200 veículos estão locados: 68,5% de ocupação.');
  });
});

describe('percentualSemSinal', () => {
  it('uma casa decimal, sem zeros à direita e sem sinal', () => {
    expect(percentualSemSinal(8.2)).toBe('8,2%');
    expect(percentualSemSinal(68)).toBe('68%');
    expect(percentualSemSinal(-3.5)).toBe('3,5%');
    expect(percentualSemSinal(0)).toBe('0%');
  });
});
