/**
 * Textos da tela Custo de manutenção e resultado da frota (tela 10, contrato custo-resultado-frota v2). Importado
 * direto por quem usa a tela (não é reexportado por `@/lib/mensagens`).
 *
 * Redesign v2 (11/12/2026): os textos do protótipo `BoCustos.html` estão aprovados pelo Kaio. Títulos em frase, sem "&" e
 * sem caixa alta. Constantes e funções sem uso na tela foram apagadas. `MENSAGEM_CUSTO_ERRO_INTERVALO` e
 * `MENSAGEM_CUSTO_PERIODO_APLICAR` são usados também pela plataforma (mensagensPlataformaCompras.ts): não mudam de valor.
 *
 * Números e valores em reais entram já formatados pelo chamador, com `@/lib/formatters`.
 */

/** Substitui {0}, {1}... pelos valores, na ordem. */
function preencher(modelo: string, ...valores: string[]): string {
  return modelo.replace(/\{(\d+)\}/g, (marca, indice: string) => valores[Number(indice)] ?? marca);
}

// Cabeçalho ------------------------------------------------------------------

/** Título da página (protótipo: "Financeiro e manutenção"). */
export const MENSAGEM_CUSTO_TITULO = 'Financeiro e manutenção';
/**
 * Subtítulo: o desenho falava de SLA e de desmobilização, sem lastro no sistema. Texto novo: separa o que segue o período
 * (custo e tempo médio) do que é a situação atual (veículos parados e ordens).
 */
export const MENSAGEM_CUSTO_DESCRICAO =
  'Custo de manutenção e tempo médio de oficina no período escolhido. Veículos parados e ordens mostram a situação atual.';

/** Botão de entrada na tela 14, no cabeçalho ao lado de "Abrir ordem". */
export const MENSAGEM_CUSTO_LINK_TELA_14 = 'Custos e resultado';
/** Link no cabeçalho da lista de ordens, que leva à tela 14 (protótipo). */
export const MENSAGEM_CUSTO_LINK_TELA_14_LISTA = 'Abrir manutenção da frota';

// Seletor de período ---------------------------------------------------------

export const MENSAGEM_CUSTO_PERIODO_GRUPO = 'Período do resultado';
export const MENSAGEM_CUSTO_PERIODO_DE = 'Data inicial';
export const MENSAGEM_CUSTO_PERIODO_ATE = 'Data final';
export const MENSAGEM_CUSTO_PERIODO_APLICAR = 'Aplicar';
export const MENSAGEM_CUSTO_ERRO_DATA_INICIAL = 'Informe a data inicial.';
export const MENSAGEM_CUSTO_ERRO_DATA_FINAL = 'Informe a data final.';
export const MENSAGEM_CUSTO_ERRO_DATA_INVALIDA = 'Informe uma data válida.';
/** Mesmo texto que o servidor manda para o período invertido (ErroPeriodoFinanceiroIntervalo). */
export const MENSAGEM_CUSTO_ERRO_INTERVALO = 'A data inicial do período não pode ser maior que a final.';

/** Mesmo texto que o servidor manda para mais de 366 dias (ErroPeriodoFinanceiroLimite). */
export function mensagemCustoErroLimite(dias: number): string {
  return preencher('O período informado passa do limite de {0} dias.', String(dias));
}

// Resultado do período (livro) ----------------------------------------------

export const MENSAGEM_CUSTO_SECAO_INDICADORES = 'Indicadores do período';
/** Título do bloco de resultado, com as datas do período (protótipo: "Resultado de 01/11/2026 a 30/11/2026"). */
export function mensagemCustoResultadoDeAte(deStr: string, ateStr: string): string {
  return preencher('Resultado de {0} a {1}', deStr, ateStr);
}
export const MENSAGEM_CUSTO_CARTAO_FATURAMENTO = 'Faturamento';
/**
 * Frase de comparação com o período anterior (protótipo): "Faturamento 14,2% acima do período de 02/10/2026 a 31/10/2026
 * (R$ 1.613.500,00)." `percentualTexto` é o módulo da variação, sem sinal; as datas e o valor vêm prontos do servidor.
 */
export function mensagemCustoVariacaoFaturamento(
  variacao: number,
  percentualTexto: string,
  deStr: string,
  ateStr: string,
  valorTexto: string,
): string {
  if (variacao === 0) {
    return preencher('Faturamento igual ao período de {0} a {1} ({2}).', deStr, ateStr, valorTexto);
  }
  const sentido = variacao > 0 ? 'acima' : 'abaixo';
  return preencher('Faturamento {0} {1} do período de {2} a {3} ({4}).', percentualTexto, sentido, deStr, ateStr, valorTexto);
}
/**
 * Frase do período anterior, quando não há variação (período anterior zero ou sem base): "Período anterior: 02/10/2026 a
 * 31/10/2026 (R$ 0,00)." As datas e o valor vêm prontos do servidor.
 */
export function mensagemCustoPeriodoAnterior(deStr: string, ateStr: string, valorTexto: string): string {
  return preencher('Período anterior: {0} a {1} ({2}).', deStr, ateStr, valorTexto);
}
/** Frase do consumo da receita pela manutenção (protótipo): "A manutenção consumiu 7,8% da receita." */
export function mensagemCustoConsumoReceita(percentualTexto: string): string {
  return preencher('A manutenção consumiu {0} da receita.', percentualTexto);
}
/** Linha de total do livro (protótipo). */
export const MENSAGEM_CUSTO_FATURAMENTO_MENOS_MANUTENCAO = 'Faturamento menos manutenção';
/** Linha de cabeçalho do grupo de custo (protótipo). */
export const MENSAGEM_CUSTO_LINHA_CUSTO_FROTA = 'Custo de manutenção da frota';
export const MENSAGEM_CUSTO_LINHA_LOCACOES = 'Locações';
export const MENSAGEM_CUSTO_LINHA_SEMINOVOS = 'Seminovos';
export const MENSAGEM_CUSTO_CARTAO_TICKET = 'Ticket médio por locação';
/** Rótulo da linha de duração média do contrato (protótipo, bloco ao lado). */
export const MENSAGEM_CUSTO_DURACAO_MEDIA = 'Duração média de contrato';
/** "4,2 diárias" ou "1,0 diária": o singular só para exatamente um. `valorTexto` já vem formatado pelo servidor. */
export function mensagemCustoDiariasTexto(valorTexto: string, singular: boolean): string {
  return preencher(singular ? '{0} diária' : '{0} diárias', valorTexto);
}
export const MENSAGEM_CUSTO_LINHA_PREVENTIVA = 'Preventiva';
export const MENSAGEM_CUSTO_LINHA_CORRETIVA = 'Corretiva';
export const MENSAGEM_CUSTO_CARTAO_IMOBILIZACAO = 'Veículos parados na oficina agora';
/**
 * Texto ao lado do número de veículos em oficina (o número vai em destaque antes): "veículo (16,7% da frota total)" para
 * um, "veículos (2,8% da frota total)" para zero ou mais de um.
 */
export function mensagemCustoVeiculosDaFrota(quantidade: number, percentualTexto: string): string {
  const palavra = quantidade === 1 ? 'veículo' : 'veículos';
  return preencher('{0} ({1} da frota total)', palavra, percentualTexto);
}

/** Rótulo do aria-label de uma barra da composição: "Locações: 69,5%". Montado aqui, não no componente. */
export function mensagemCustoBarraComposicao(rotulo: string, percentualTexto: string): string {
  return preencher('{0}: {1}', rotulo, percentualTexto);
}
/** Rótulo da linha de tempo médio no bloco de veículos parados (protótipo). */
export const MENSAGEM_CUSTO_TEMPO_MEDIO = 'Tempo médio na oficina';
/** "3,4 dias" ou "1,0 dia": o singular só para exatamente um dia. */
export function mensagemCustoDiasTexto(valorTexto: string, singular: boolean): string {
  return preencher(singular ? '{0} dia' : '{0} dias', valorTexto);
}
/** Nome do tipo de ordem aberta no bloco de veículos parados: "preventiva" para 1, "preventivas" para os outros números. */
export function mensagemCustoRotuloAbertasDoTipo(quantidade: number, singular: string, plural: string): string {
  return quantidade === 1 ? singular : plural;
}
/** Nome acessível da barra dos veículos parados: "7 em manutenção preventiva e 5 em corretiva." */
export function mensagemCustoParadosPorTipo(preventivas: string, corretivas: string): string {
  return preencher('{0} em manutenção preventiva e {1} em corretiva.', preventivas, corretivas);
}
/** Rótulos do bloco de veículos parados (protótipo): "preventiva(s)" e "corretiva(s)". */
export const MENSAGEM_CUSTO_BLOCO_PREVENTIVAS = 'preventiva';
export const MENSAGEM_CUSTO_BLOCO_PREVENTIVAS_PLURAL = 'preventivas';
export const MENSAGEM_CUSTO_BLOCO_CORRETIVAS = 'corretiva';
export const MENSAGEM_CUSTO_BLOCO_CORRETIVAS_PLURAL = 'corretivas';
export const MENSAGEM_CUSTO_ERRO_CARTOES = 'Não foi possível carregar o resultado da frota.';
/** Botão de nova tentativa do bloco (mesmo texto do EstadoErro padrão). */
export const MENSAGEM_CUSTO_TENTAR_NOVAMENTE = 'Tentar novamente';
/** Falha numa nova consulta do mesmo período: os números que já estavam na tela continuam. */
export const MENSAGEM_CUSTO_ERRO_ATUALIZAR = 'Não foi possível atualizar agora. Mostrando os últimos valores carregados.';
/** Período sem ordem encerrada e sem receita (quem vê valores). */
export const MENSAGEM_CUSTO_VAZIO_COM_VALORES = 'Nenhuma ordem encerrada e nenhuma receita no período.';
/** Período sem ordem encerrada (quem não vê valores). */
export const MENSAGEM_CUSTO_VAZIO_SEM_VALORES = 'Nenhuma ordem encerrada no período.';

// Composição da receita ------------------------------------------------------

/** Título do bloco da composição (protótipo). */
export const MENSAGEM_CUSTO_COMPOSICAO_TITULO = 'Composição da receita';
/** Nomes das partes da composição (protótipo: "Locações 69,5%", "Seminovos 30,5%"). */
export const MENSAGEM_CUSTO_COMPOSICAO_LOCACOES = 'Locações';
export const MENSAGEM_CUSTO_COMPOSICAO_SEMINOVOS = 'Seminovos';

// Tabela de ordens -----------------------------------------------------------

/** Título da tabela (protótipo). */
export const MENSAGEM_CUSTO_TABELA_TITULO = 'Ordens de manutenção';
/** A tabela não é filtrada pelo período (a lista de ordens não tem filtro de data). */
export const MENSAGEM_CUSTO_TABELA_DESCRICAO = 'Todas as ordens da frota, abertas e encerradas. Não depende do período escolhido.';
export const MENSAGEM_CUSTO_TABELA_LEGENDA = 'Ordens de manutenção da frota';
/** "1 ordem" ou "38 ordens". */
export function mensagemCustoOrdensNoTotal(quantidade: number, quantidadeTexto: string): string {
  return quantidade === 1 ? `${quantidadeTexto} ordem` : `${quantidadeTexto} ordens`;
}
/** Placeholder da busca (desenho). */
export const MENSAGEM_CUSTO_BUSCA = 'Filtrar por placa, OS ou modelo...';
export const MENSAGEM_CUSTO_BUSCA_ROTULO = 'Buscar por placa, OS ou modelo';
export const MENSAGEM_CUSTO_TIPO_GRUPO = 'Tipo de ordem';
export const MENSAGEM_CUSTO_TIPO_PREVENTIVAS = 'Preventivas';
export const MENSAGEM_CUSTO_TIPO_CORRETIVAS = 'Corretivas';
/**
 * Rótulo do filtro com o número entre parênteses: "Preventivas (2)", "Todas (1.234)". Sem número (null ou vazio, enquanto a
 * contagem carrega ou se falhou), só o rótulo. `totalTexto` já vem formatado em pt-BR.
 */
export function mensagemCustoFiltroComTotal(rotulo: string, totalTexto: string | null): string {
  if (totalTexto === null || totalTexto.trim() === '') return rotulo;
  return `${rotulo} (${totalTexto})`;
}
