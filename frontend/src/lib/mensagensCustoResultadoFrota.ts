/**
 * Textos da tela Custo de manutenção e resultado da frota (tela 10, contrato custo-resultado-frota v2). Importado
 * direto por quem usa a tela (não é reexportado por `@/lib/mensagens`).
 *
 * Os textos que já existem na tela 14 são reaproveitados daquele arquivo (ex.: status, colunas iguais).
 * Números e valores em reais entram já formatados pelo chamador, com `@/lib/formatters`.
 */

/** Substitui {0}, {1}... pelos valores, na ordem. */
function preencher(modelo: string, ...valores: string[]): string {
  return modelo.replace(/\{(\d+)\}/g, (marca, indice: string) => valores[Number(indice)] ?? marca);
}

// Cabeçalho ------------------------------------------------------------------

/** Selo do cabeçalho (desenho). */
export const MENSAGEM_CUSTO_ROTULO_MODULO = 'Módulo Integrado';
/** Título da página (desenho, texto fixo). */
export const MENSAGEM_CUSTO_TITULO = 'Financeiro & Manutenção';
/**
 * Subtítulo: o desenho falava de SLA e de desmobilização, sem lastro no sistema. Texto novo: separa o que segue o período
 * (custo e tempo médio) do que é a situação atual (veículos parados e ordens).
 */
export const MENSAGEM_CUSTO_DESCRICAO =
  'Custo de manutenção e tempo médio de oficina no período escolhido. Veículos parados e ordens mostram a situação atual.';

/**
 * Linha do cabeçalho com o período, ao lado do selo "Módulo Integrado" (lugar da "Competência" do desenho). As datas vêm
 * prontas do servidor (deStr e ateStr): não passam por Date.
 */
export function mensagemCustoPeriodo(deStr: string, ateStr: string): string {
  return preencher('Período: {0} a {1}', deStr, ateStr);
}
/** Botão de entrada na tela 14, no cabeçalho ao lado de "Abrir ordem". */
export const MENSAGEM_CUSTO_LINK_TELA_14 = 'Custos e resultado';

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

// Cartões --------------------------------------------------------------------

export const MENSAGEM_CUSTO_SECAO_INDICADORES = 'Indicadores do período';
export const MENSAGEM_CUSTO_CARTAO_FATURAMENTO = 'Faturamento';
/**
 * Linha de baixo do cartão de faturamento: "vs. 02/10/2026 a 31/10/2026 (R$ 1.613.500,00)". As datas e o valor vêm
 * prontos do servidor (deAnteriorStr, ateAnteriorStr e faturamentoAnteriorStr).
 */
export function mensagemCustoVsAnterior(deStr: string, ateStr: string, valorTexto: string): string {
  return preencher('vs. {0} a {1} ({2})', deStr, ateStr, valorTexto);
}
export const MENSAGEM_CUSTO_LINHA_LOCACOES = 'Locações:';
export const MENSAGEM_CUSTO_LINHA_SEMINOVOS = 'Seminovos:';
export const MENSAGEM_CUSTO_CARTAO_TICKET = 'Ticket Médio / Locação';
/** Rótulo ao lado da pílula de duração no cartão do ticket (desenho). */
export const MENSAGEM_CUSTO_DURACAO_MEDIA = 'Duração média de contrato';
/** "4,2 diárias" ou "1,0 diária": o singular só para exatamente um. `valorTexto` já vem formatado pelo servidor. */
export function mensagemCustoDiariasTexto(valorTexto: string, singular: boolean): string {
  return preencher(singular ? '{0} diária' : '{0} diárias', valorTexto);
}
export const MENSAGEM_CUSTO_CARTAO_CUSTO = 'Custo Manutenção Frota';
/** Selo do custo sobre a receita: "7,8% da receita". Sem receita, o percentual vem como traço. */
export function mensagemCustoDaReceita(percentualTexto: string): string {
  return preencher('{0} da receita', percentualTexto);
}
export const MENSAGEM_CUSTO_LINHA_PREVENTIVA = 'Preventiva:';
/** Trocado de "Sinistro/Corret." (desenho) para o que existe no sistema. */
export const MENSAGEM_CUSTO_LINHA_CORRETIVA = 'Corretiva:';
export const MENSAGEM_CUSTO_CARTAO_IMOBILIZACAO = 'Imobilização em Oficina';
/**
 * Texto ao lado do número de veículos em oficina (o número vai em negrito antes): "veículo (16,7% da frota total)" para
 * um, "veículos (2,8% da frota total)" para zero ou mais de um. Antes saía "1 veículos".
 */
export function mensagemCustoVeiculosDaFrota(quantidade: number, percentualTexto: string): string {
  const palavra = quantidade === 1 ? 'veículo' : 'veículos';
  return preencher('{0} ({1} da frota total)', palavra, percentualTexto);
}

/** Rótulo do aria-label de uma barra da composição: "Locações: 69,5%". Montado aqui, não no componente. */
export function mensagemCustoBarraComposicao(rotulo: string, percentualTexto: string): string {
  return preencher('{0}: {1}', rotulo, percentualTexto);
}
/** Trocado de "SLA Médio de Devolução" (SLA contratado não existe no sistema). O valor vai em negrito ao lado. */
export const MENSAGEM_CUSTO_TEMPO_MEDIO = 'Tempo médio na oficina:';
/** "3,4 dias" ou "1,0 dia": o singular só para exatamente um dia. */
export function mensagemCustoDiasTexto(valorTexto: string, singular: boolean): string {
  return preencher(singular ? '{0} dia' : '{0} dias', valorTexto);
}
/** "22 unid." (desenho). */
export function mensagemCustoUnidades(quantidadeTexto: string): string {
  return preencher('{0} unid.', quantidadeTexto);
}
/** Trocados de "Programadas" e "Sinistros / Funilaria" (desenho). */
export const MENSAGEM_CUSTO_BLOCO_PREVENTIVAS = 'Preventivas';
export const MENSAGEM_CUSTO_BLOCO_CORRETIVAS = 'Corretivas';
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

/** Trocado de "Composição de Receita & Extras": o desenho tinha Upsell, que não existe. */
export const MENSAGEM_CUSTO_COMPOSICAO_TITULO = 'Composição da receita';
export const MENSAGEM_CUSTO_COMPOSICAO_DESCRICAO = 'Locações e seminovos no período.';
/** Trocados de "Locações Regulares (Diárias + Km livre)" e "Seminovos / Venda de Ativos". */
export const MENSAGEM_CUSTO_COMPOSICAO_LOCACOES = 'Locações';
export const MENSAGEM_CUSTO_COMPOSICAO_SEMINOVOS = 'Seminovos';

// Tabela de ordens -----------------------------------------------------------

/** Trocado de "Ordens de Serviço em Aberto & Sinistros": a tabela mostra abertas e encerradas. */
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
/** Trocado de "Custo Estimado" (desenho): o custo é o real, nulo enquanto a ordem está aberta. */
export const MENSAGEM_CUSTO_COLUNA_CUSTO = 'Custo';
/** Oitava coluna da tabela (desenho): botão "Encerrar OS" nas ordens abertas. */
export const MENSAGEM_CUSTO_COLUNA_ACOES = 'Ações Operacionais';
/** Número da ordem no nome acessível do botão "Encerrar OS" (só para leitor de tela): "#8841", como na tela 14. */
export function mensagemCustoNumeroOrdem(idManutencao: number): string {
  return `#${idManutencao}`;
}

