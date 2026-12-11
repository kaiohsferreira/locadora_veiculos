/**
 * Textos da tela 30 (Pagamentos e Faturas do cliente, P7-FE-02). Os textos do desenho estão sem mudança, exceto os
 * marcados como "ajustado" (decisão do Kaio, contrato pagamento, grupo C) e os marcados como "novo" (listados para o
 * Kaio antes do commit).
 */
import { formatarNumero } from '@/lib/formatters';
import type { PeriodoPagamentosCliente } from '@/types/pagamentos';

// Cabeçalho ------------------------------------------------------------------

/** Título da página e da aba do navegador (protótipo de dez/2026: sentença, sem "&"). */
export const MENSAGEM_PAGAMENTOS_TITULO_PAGINA = 'Pagamentos e faturas';
/** Subtítulo (ajustado: decisão 5 do grupo C). */
export const MENSAGEM_PAGAMENTOS_DESCRICAO = 'Consulte o extrato detalhado das suas cobranças.';
/** Migalha de pão, primeiro item, com link para o início (protótipo). */
export const MENSAGEM_PAGAMENTOS_MIGALHA_INICIO = 'Portal do cliente';
/** Migalha de pão, item atual (protótipo). */
export const MENSAGEM_PAGAMENTOS_MIGALHA_ATUAL = 'Financeiro e pagamentos';
/** Rótulo do bloco de resumo para leitores de tela (protótipo). */
export const MENSAGEM_PAGAMENTOS_RESUMO_ROTULO = 'Resumo das cobranças';
/** Nome da trilha de navegação para leitores de tela (novo). */
export const MENSAGEM_PAGAMENTOS_NAVEGACAO_CAMINHO = 'Caminho da página';

// Gaveta de PIX (P7-FE-02, contrato pagamento-pix; textos aprovados em 20/11/2026) --------

/** Título da gaveta (desenho, html da gaveta). */
export const MENSAGEM_PIX_TITULO = 'Pagamento seguro AutoVia';
/** Rótulo do valor no bloco de resumo (desenho). */
export const MENSAGEM_PIX_VALOR_FATURA = 'Valor da fatura';
/** Vencimento curto no selo do bloco de resumo: "Venc. 22/11". */
export function mensagemPixVencimentoCurto(diaEMes: string): string {
  return `Venc. ${diaEMes}`;
}
/** Estado gerando: enquanto o servidor responde. */
export const MENSAGEM_PIX_GERANDO = 'Gerando seu PIX...';
/** Texto abaixo do QR (desenho). */
export const MENSAGEM_PIX_ESCANEIE = 'Escaneie com o app do seu Banco';
/** Texto antes da contagem regressiva (desenho). */
export const MENSAGEM_PIX_CONTAGEM_ANTES = 'O código expira em';
/** Alternativa textual do QR Code (acessibilidade). */
export const MENSAGEM_PIX_QR_ALT = 'QR Code para pagamento via PIX';
/** Nome acessível do campo somente leitura do copia e cola. Aprovado pelo Kaio em 21/11/2026. */
export const MENSAGEM_PIX_CAMPO_CODIGO = 'Código PIX copia e cola';
/** Botão do copia e cola (desenho). */
export const MENSAGEM_PIX_COPIAR = 'Copiar';
/** Feedback do Copiar, por 2 segundos. */
export const MENSAGEM_PIX_CODIGO_COPIADO = 'Código copiado';
/** Estado expirado: quando a contagem chega a zero. */
export const MENSAGEM_PIX_EXPIROU = 'O código PIX expirou.';
/** Botão do estado expirado: chama a mesma rota, que gera outro PIX. */
export const MENSAGEM_PIX_GERAR_NOVO = 'Gerar novo código';
/** Botão do estado erro. */
export const MENSAGEM_PIX_TENTAR_NOVAMENTE = 'Tentar novamente';
/** Rótulo do botão de fechar a gaveta (mesmo texto da gaveta de funcionário). Aprovado pelo Kaio em 21/11/2026. */
export const MENSAGEM_PIX_FECHAR = 'Fechar';

// Faixa de pendência ------------------------------------------------------------

/** Faixa laranja: "Você possui 1 cobrança pendente." ou "Você possui N cobranças pendentes." (ajustado, decisão 5). */
export function mensagemFaixaPendencias(quantidade: number): string {
  if (quantidade === 1) return 'Você possui 1 cobrança pendente.';
  return `Você possui ${formatarNumero(quantidade)} cobranças pendentes.`;
}

/** Botão do resumo, com o total pendente como veio do servidor (protótipo: "Pagar fatura R$ 479,60"). */
export function mensagemBotaoPagarFatura(totalStr: string): string {
  return `Pagar fatura ${totalStr}`;
}

// Resumo --------------------------------------------------------------------------

/** Primeira linha do resumo quando não há nenhuma cobrança pendente (novo). */
export const MENSAGEM_PAGAMENTOS_SEM_COBRANCAS_PENDENTES = 'Nenhuma cobrança pendente.';

/** Aviso quando a cobrança única já foi paga no meio do caminho, e linha de baixo sem pendente (texto anterior). */
export const MENSAGEM_PAGAMENTOS_SEM_PENDENTES = 'Nenhuma fatura aguardando regularização';

export const MENSAGEM_PAGAMENTOS_CARTAO_LIQUIDADO = 'Total liquidado no ano';

/** Linha de baixo do lado branco do resumo: "1 cobrança quitada, exercício 2026" (protótipo). */
export function mensagemLiquidadoNoExercicio(quantidade: number, ano: number): string {
  return `${mensagemCobrancasQuitadas(quantidade)}, exercício ${ano}`;
}

/** "N cobranças quitadas" com singular (decisão 9). Usada dentro de mensagemLiquidadoNoExercicio. */
export function mensagemCobrancasQuitadas(quantidade: number): string {
  if (quantidade === 1) return '1 cobrança quitada';
  return `${formatarNumero(quantidade)} cobranças quitadas`;
}

/** Linha de baixo do bloco preto, ajustada ao número (protótipo): "1 fatura aguardando regularização." */
export function mensagemFaturasAguardandoRegularizacao(quantidade: number): string {
  if (quantidade === 1) return '1 fatura aguardando regularização.';
  return `${formatarNumero(quantidade)} faturas aguardando regularização.`;
}

/**
 * Segunda frase do bloco preto: o vencimento da cobrança pendente mais antiga. Os dias e a data vêm prontos do servidor
 * (dias: 0 hoje, 1 amanhã, negativo vencida; data: dd/MM/yyyy como veio). Nulo quando falta um dos dois.
 */
export function mensagemVencimentoFatura(
  diasParaVencimento: number | null | undefined,
  vencimentoStr: string | null | undefined,
): string | null {
  if (typeof diasParaVencimento !== 'number' || !Number.isInteger(diasParaVencimento)) return null;
  if (!vencimentoStr) return null;
  if (diasParaVencimento === 0) return `Vence hoje, ${vencimentoStr}.`;
  if (diasParaVencimento === 1) return `Vence amanhã, ${vencimentoStr}.`;
  if (diasParaVencimento > 1) return `Vence em ${formatarNumero(diasParaVencimento)} dias, ${vencimentoStr}.`;
  if (diasParaVencimento === -1) return `Venceu ontem, ${vencimentoStr}.`;
  return `Venceu há ${formatarNumero(-diasParaVencimento)} dias, ${vencimentoStr}.`;
}

/** Bloco preto com a quantidade pendente e, quando o servidor manda, o vencimento na mesma linha: sem vencimento, só a primeira frase. */
export function mensagemFaturasComVencimento(
  quantidade: number,
  diasParaVencimento: number | null | undefined,
  vencimentoStr: string | null | undefined,
): string {
  const vencimento = mensagemVencimentoFatura(diasParaVencimento, vencimentoStr);
  const primeira = mensagemFaturasAguardandoRegularizacao(quantidade);
  return vencimento === null ? primeira : `${primeira} ${vencimento}`;
}

// Abas e filtros ----------------------------------------------------------------

export const MENSAGEM_PAGAMENTOS_NAVEGACAO_ABAS = 'Situação das cobranças';
export const MENSAGEM_PAGAMENTOS_ABA_TODOS = 'Todos';

/** Aba Pendentes com contagem; sem contagem enquanto o resumo não chega. */
export function mensagemAbaPendentes(quantidade: number | null): string {
  return quantidade === null ? 'Pendentes' : `Pendentes (${formatarNumero(quantidade)})`;
}

/** Aba Pagos com contagem; sem contagem enquanto o resumo não chega. */
export function mensagemAbaPagos(quantidade: number | null): string {
  return quantidade === null ? 'Pagos' : `Pagos (${formatarNumero(quantidade)})`;
}

export const MENSAGEM_PAGAMENTOS_PERIODO_ROTULO = 'Período das cobranças';

/** Rótulo de cada período do seletor (protótipo; "Ano atual" leva o ano). */
export function mensagemPeriodo(periodo: PeriodoPagamentosCliente, ano: number): string {
  switch (periodo) {
    case 'DOZE_MESES':
      return 'Últimos 12 meses';
    case 'ANO_ATUAL':
      return `Ano atual (${ano})`;
    case 'SEIS_MESES':
      return 'Últimos 6 meses';
    case 'TUDO':
      return 'Histórico completo';
  }
}

// Tabela -------------------------------------------------------------------------

export const MENSAGEM_PAGAMENTOS_LEGENDA_TABELA = 'Cobranças do cliente';
export const MENSAGEM_PAGAMENTOS_CABECALHO_DESCRICAO = 'Descrição e serviço';
export const MENSAGEM_PAGAMENTOS_CABECALHO_LOCACAO = 'Locação relacionada';
export const MENSAGEM_PAGAMENTOS_CABECALHO_VENCIMENTO = 'Vencimento';
export const MENSAGEM_PAGAMENTOS_CABECALHO_VALOR = 'Valor total';
export const MENSAGEM_PAGAMENTOS_CABECALHO_STATUS = 'Status';
export const MENSAGEM_PAGAMENTOS_CABECALHO_ACOES = 'Ações rápidas';

/** Número da cobrança, embaixo do tipo (ajustado: decisão 12). */
export function mensagemCobrancaNumero(idPagamento: number): string {
  return `Cobrança nº ${idPagamento}`;
}

/** Origem da locação (ajustado: decisão 12). */
export function mensagemLocacaoNumero(idLocacao: number): string {
  return `Locação nº ${idLocacao}`;
}

/** Origem da venda (ajustado: decisão 12). */
export function mensagemVendaNumero(idVenda: number): string {
  return `Venda nº ${idVenda}`;
}

/** Subtexto do vencimento de cobrança pendente. */
export function mensagemVencimento(diasParaVencer: number): string {
  if (diasParaVencer === 0) return 'Vence hoje';
  if (diasParaVencer === 1) return 'Vence amanhã';
  return `Vence em ${formatarNumero(diasParaVencer)} dias`;
}

/** Subtexto do vencimento de cobrança atrasada (dias é positivo). */
export function mensagemVencidaHa(dias: number): string {
  if (dias === 1) return 'Vencida há 1 dia';
  return `Vencida há ${formatarNumero(dias)} dias`;
}

/** Subtexto do vencimento de cobrança paga, com a forma usada. */
export function mensagemPagoVia(rotuloForma: string): string {
  return `Pago via ${rotuloForma}`;
}

/** Botão de pagar da linha (ligado: abre a gaveta do PIX; ver BotaoPagar). */
export const MENSAGEM_PAGAMENTOS_PAGAR_AGORA = 'Pagar agora';

/** Etiqueta do status pago (desenho). */
export const MENSAGEM_PAGAMENTOS_COMPENSADO = 'Compensado';

// Estados ------------------------------------------------------------------------

export const MENSAGEM_PAGAMENTOS_VAZIO_TITULO = 'Você ainda não tem cobranças.';
export const MENSAGEM_PAGAMENTOS_VAZIO_FILTRO_TITULO = 'Nenhuma cobrança neste filtro.';
export const MENSAGEM_PAGAMENTOS_RODAPE_ITENS = 'cobranças';
export const MENSAGEM_PAGAMENTOS_ERRO_RESUMO = 'Não foi possível carregar o resumo das cobranças.';
