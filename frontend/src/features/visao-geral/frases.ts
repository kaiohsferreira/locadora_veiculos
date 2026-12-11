/**
 * Frases da visão geral (redesign O1, VisaoGeral.html): cada bloco do resumo vira uma frase, com os números em negrito.
 * Função pura, sem React: o componente só desenha os trechos. Nenhum número é inventado. Sem permissão de valores, a frase
 * dá só as quantidades (ou diz que o valor não aparece neste perfil) e a nota de permissão vai em linha própria
 * (`montarNotaValores`).
 */
import { formatarMoeda, formatarNumero } from '@/lib/formatters';
import { formatarVariacaoPercentual, sentidoVariacao } from '@/lib/formatadoresPainel';
import {
  FRASE_PERIODO_VISAO_GERAL,
  MENSAGEM_VISAO_ABAIXO_PERIODO_ANTERIOR,
  MENSAGEM_VISAO_ABRIR_FINANCEIRO,
  MENSAGEM_VISAO_ABRIR_LOCACOES,
  MENSAGEM_VISAO_ACIMA_PERIODO_ANTERIOR,
  MENSAGEM_VISAO_BLOCO_COBRANCAS,
  MENSAGEM_VISAO_BLOCO_HOJE,
  MENSAGEM_VISAO_BLOCO_RECEITA,
  MENSAGEM_VISAO_COBRANCAS_SEM_VALOR_E,
  MENSAGEM_VISAO_ENTRARAM,
  MENSAGEM_VISAO_FROTA_DE_OCUPACAO,
  MENSAGEM_VISAO_FROTA_DOS,
  MENSAGEM_VISAO_FROTA_VEICULOS_LOCADOS,
  MENSAGEM_VISAO_NOTA_VALORES,
  MENSAGEM_VISAO_RECEITA_OCULTA,
  mensagemVisaoCobrancasAbertasSemValor,
  mensagemVisaoCobrancasEmAberto,
  mensagemVisaoCobrancasVencidas,
  mensagemVisaoDevolucoes,
  mensagemVisaoLocacoesAtivas,
} from '@/lib/mensagensPainel';
import { CAMINHOS } from '@/routes/caminhos';
import type { PeriodoVisaoGeral, RespostaVisaoGeral } from '@/types/painel';

/** Um pedaço da frase. `negrito` para números; `perigo` para o valor em atraso (vermelho, com o número). */
export interface TrechoFrase {
  texto: string;
  negrito?: boolean;
  perigo?: boolean;
}

/** Link "Abrir ..." do fim do bloco. */
export interface LinkBloco {
  rotulo: string;
  caminho: string;
}

export type ChaveBlocoResumo = 'hoje' | 'cobrancas' | 'receita';

/** Um bloco do resumo: título em texto secundário, frase e link opcional (sem link quando não há permissão). */
export interface BlocoResumo {
  chave: ChaveBlocoResumo;
  titulo: string;
  trechos: TrechoFrase[];
  link: LinkBloco | null;
}

export interface OpcoesBlocosResumo {
  periodo: PeriodoVisaoGeral;
  /** Pode abrir o painel financeiro (cobranças e receita). Vem de `CARGOS_VER_PAINEL_FINANCEIRO`. */
  podeVerFinanceiro: boolean;
}

const t = (texto: string): TrechoFrase => ({ texto });
const numero = (quantidade: number): TrechoFrase => ({ texto: formatarNumero(quantidade), negrito: true });
const valorEmReais = (valor: number | null, perigo = false): TrechoFrase => ({
  texto: formatarMoeda(valor),
  negrito: true,
  perigo,
});

/**
 * Percentual com até uma casa decimal, sem sinal: 8,2 → "8,2%", 68 → "68%". Usado nas frases, em que o sentido já vem
 * das palavras "acima" e "abaixo" (ou do texto da frota).
 */
export function percentualSemSinal(valor: number): string {
  return (formatarVariacaoPercentual(valor) ?? '').replace(/^[+-]/, '');
}

/** Bloco "Hoje": devoluções previstas e locações ativas. Sempre tem link para as locações. */
function blocoHoje(resposta: RespostaVisaoGeral): BlocoResumo {
  const { devolucoesPrevistasHoje: devolucoes, locacoesAtivas: ativas } = resposta;
  return {
    chave: 'hoje',
    titulo: MENSAGEM_VISAO_BLOCO_HOJE,
    trechos: [numero(devolucoes), t(` ${mensagemVisaoDevolucoes(devolucoes)} `), numero(ativas), t(` ${mensagemVisaoLocacoesAtivas(ativas)}`)],
    link: { rotulo: MENSAGEM_VISAO_ABRIR_LOCACOES, caminho: CAMINHOS.locacoes },
  };
}

/**
 * Bloco "Cobranças": valor em atraso e quantidade vencida; valor a receber e quantidade em aberto. Sem valor em reais, a
 * frase dá só as quantidades. Não tem link: o destino (o financeiro) já é o do bloco Receita.
 */
function blocoCobrancas(resposta: RespostaVisaoGeral): BlocoResumo {
  const { valoresVisiveis, emAtraso, aReceber, quantidadeCobrancasVencidas: vencidas, quantidadeCobrancasEmAberto: abertas } = resposta;
  const trechos: TrechoFrase[] = valoresVisiveis
    ? [
        valorEmReais(emAtraso, true),
        t(' em atraso, em '),
        numero(vencidas),
        t(` ${mensagemVisaoCobrancasVencidas(vencidas)}. `),
        valorEmReais(aReceber),
        t(' a receber, em '),
        numero(abertas),
        t(` ${mensagemVisaoCobrancasEmAberto(abertas)}`),
      ]
    : [
        numero(vencidas),
        t(` ${mensagemVisaoCobrancasVencidas(vencidas)} ${MENSAGEM_VISAO_COBRANCAS_SEM_VALOR_E} `),
        numero(abertas),
        t(` ${mensagemVisaoCobrancasAbertasSemValor(abertas)}.`),
      ];
  return { chave: 'cobrancas', titulo: MENSAGEM_VISAO_BLOCO_COBRANCAS, trechos, link: null };
}

/**
 * Bloco "Receita": quanto entrou no período e a variação em relação ao período anterior. A cláusula da variação some
 * quando não há variação ou quando ela é zero (não se escreve "0% acima").
 */
function blocoReceita(resposta: RespostaVisaoGeral, periodo: PeriodoVisaoGeral, podeVerFinanceiro: boolean): BlocoResumo {
  const link = podeVerFinanceiro ? { rotulo: MENSAGEM_VISAO_ABRIR_FINANCEIRO, caminho: CAMINHOS.financeiro } : null;
  if (!resposta.valoresVisiveis) {
    return { chave: 'receita', titulo: MENSAGEM_VISAO_BLOCO_RECEITA, trechos: [t(MENSAGEM_VISAO_RECEITA_OCULTA)], link };
  }
  const variacao = resposta.variacaoReceitaPercentual;
  const sentido = sentidoVariacao(variacao);
  const trechos: TrechoFrase[] = [
    t(`${MENSAGEM_VISAO_ENTRARAM} `),
    valorEmReais(resposta.receitaPeriodo),
    t(` ${FRASE_PERIODO_VISAO_GERAL[periodo]}`),
  ];
  if (variacao !== null && variacao !== undefined && sentido !== null && sentido !== 'neutra') {
    trechos.push(
      t(', '),
      { texto: percentualSemSinal(variacao), negrito: true },
      t(` ${sentido === 'alta' ? MENSAGEM_VISAO_ACIMA_PERIODO_ANTERIOR : MENSAGEM_VISAO_ABAIXO_PERIODO_ANTERIOR}`),
    );
  }
  trechos.push(t('.'));
  return { chave: 'receita', titulo: MENSAGEM_VISAO_BLOCO_RECEITA, trechos, link };
}

/** Os três blocos do resumo do período, na ordem do desenho: Hoje, Cobranças e Receita. */
export function montarBlocosResumo(resposta: RespostaVisaoGeral, opcoes: OpcoesBlocosResumo): BlocoResumo[] {
  return [blocoHoje(resposta), blocoCobrancas(resposta), blocoReceita(resposta, opcoes.periodo, opcoes.podeVerFinanceiro)];
}

/**
 * Nota em linha própria, abaixo dos blocos, quando a resposta não traz valores em reais (quem vê: Administrador e
 * Financeiro). Com valores, não há nota.
 */
export function montarNotaValores(resposta: RespostaVisaoGeral): string | null {
  return resposta.valoresVisiveis ? null : MENSAGEM_VISAO_NOTA_VALORES;
}

/**
 * Frase da situação da frota: "137 dos 200 veículos estão locados: 68,5% de ocupação.". Usa o total e a taxa da própria
 * resposta do servidor (a mesma conta do cartão de ocupação).
 */
export function montarFraseFrota(resposta: RespostaVisaoGeral): TrechoFrase[] {
  return [
    numero(resposta.veiculosLocados),
    t(` ${MENSAGEM_VISAO_FROTA_DOS} `),
    numero(resposta.totalVeiculos),
    t(` ${MENSAGEM_VISAO_FROTA_VEICULOS_LOCADOS} `),
    { texto: percentualSemSinal(resposta.taxaOcupacaoPercentual), negrito: true },
    t(` ${MENSAGEM_VISAO_FROTA_DE_OCUPACAO}`),
  ];
}
