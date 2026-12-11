/**
 * Textos da tela Contas a receber (P7-FE-01, tela 09 em versão mínima; redesign de 11/12/2026, protótipo BoFinanceiro).
 * Reexportados por `@/lib/mensagens`.
 *
 * Os textos do protótipo foram aprovados pelo Kaio no redesign: títulos em frase, sem "&", "·" nem "→". Os textos que
 * não mudaram continuam como estavam (aprovados em 20/11/2026 e 21/11/2026). Os números entram já formatados pelo
 * chamador; os valores em reais e as datas vêm do servidor nos campos Str.
 */

/** Substitui {0}, {1}... pelos valores, na ordem. */
function preencher(modelo: string, ...valores: string[]): string {
  return modelo.replace(/\{(\d+)\}/g, (marca, indice: string) => valores[Number(indice)] ?? marca);
}

// Cabeçalho ------------------------------------------------------------------

/** Título do documento (aba do navegador): o mesmo título da página. */
export const MENSAGEM_FINANCEIRO_TITULO_DOCUMENTO = 'Contas a receber';
export const MENSAGEM_FINANCEIRO_TITULO = 'Contas a receber';
export const MENSAGEM_FINANCEIRO_SUBTITULO = 'Recebido, a receber, em atraso e ticket médio das cobranças da locadora.';
/** Link do cabeçalho para a tela de custos e resultado (protótipo). Só aparece para quem tem acesso a ela. */
export const MENSAGEM_FINANCEIRO_LINK_CUSTOS = 'Custos e resultado';

/** Período usado pelos números e pela tabela (datas já formatadas pelo servidor). */
export function mensagemFinanceiroPeriodo(deStr: string, ateStr: string): string {
  return preencher('Período: {0} a {1}', deStr, ateStr);
}

// Resumo do mês -------------------------------------------------------------

/** Nome acessível da faixa de recebimento (a barra não tem texto próprio). */
export const MENSAGEM_FINANCEIRO_NOME_RESUMO = 'Resumo do mês';

/**
 * Frase de leitura da faixa: "Do total cobrado no mês, 62% já foi recebido, 28% ainda vai vencer e 10% está em atraso."
 * Os percentuais chegam já arredondados pelo chamador.
 */
export function mensagemFinanceiroFaixaRecebimento(percentualRecebido: number, percentualAReceber: number, percentualAtraso: number): string {
  return preencher(
    'Do total cobrado no mês, {0}% já foi recebido, {1}% ainda vai vencer e {2}% está em atraso.',
    String(percentualRecebido),
    String(percentualAReceber),
    String(percentualAtraso),
  );
}

export const MENSAGEM_FINANCEIRO_CARTAO_RECEBIDO = 'Recebido no mês';
export const MENSAGEM_FINANCEIRO_CARTAO_A_RECEBER = 'A receber no mês';
export const MENSAGEM_FINANCEIRO_CARTAO_EM_ATRASO = 'Em atraso';
export const MENSAGEM_FINANCEIRO_CARTAO_TICKET = 'Ticket médio';
export const MENSAGEM_FINANCEIRO_LINHA_TICKET = 'por cobrança paga';
/** Link de apoio do número "Em atraso": leva à tabela de títulos. */
export const MENSAGEM_FINANCEIRO_LINK_COBRAR = 'Ver quem cobrar';

/** "1 pagamento recebido" ou "2 pagamentos recebidos". `quantidadeTexto` já vem formatado. */
export function mensagemFinanceiroLinhaRecebido(quantidade: number, quantidadeTexto: string): string {
  return quantidade === 1
    ? `${quantidadeTexto} pagamento recebido`
    : `${quantidadeTexto} pagamentos recebidos`;
}

/** "1 título" ou "142 títulos". */
export function mensagemFinanceiroLinhaAReceber(quantidade: number, quantidadeTexto: string): string {
  return quantidade === 1 ? `${quantidadeTexto} título` : `${quantidadeTexto} títulos`;
}

/** "1 título vencido" ou "24 títulos vencidos". */
export function mensagemFinanceiroLinhaEmAtraso(quantidade: number, quantidadeTexto: string): string {
  return quantidade === 1 ? `${quantidadeTexto} título vencido` : `${quantidadeTexto} títulos vencidos`;
}

// Abas -----------------------------------------------------------------------

/** Nome acessível do grupo de abas da tabela. */
export const MENSAGEM_FINANCEIRO_FILTRO_TITULOS = 'Filtrar títulos';
export const MENSAGEM_FINANCEIRO_ABA_TODOS = 'Todos os títulos';
export const MENSAGEM_FINANCEIRO_ABA_EM_ATRASO = 'Em atraso';
export const MENSAGEM_FINANCEIRO_ABA_VENCE_HOJE = 'A vencer hoje';
export const MENSAGEM_FINANCEIRO_ABA_PAGOS = 'Pagos recentemente';

/** Rótulo da aba com o contador entre parênteses, ex.: "Em atraso (24)". Sem contador (ainda carregando), só o rótulo. */
export function mensagemFinanceiroAbaComContador(rotulo: string, quantidadeTexto: string | undefined): string {
  return quantidadeTexto === undefined ? rotulo : preencher('{0} ({1})', rotulo, quantidadeTexto);
}

// Tabela ---------------------------------------------------------------------

export const MENSAGEM_FINANCEIRO_COLUNA_ORIGEM = 'Origem / contrato';
export const MENSAGEM_FINANCEIRO_COLUNA_CLIENTE = 'Cliente / devedor';
export const MENSAGEM_FINANCEIRO_COLUNA_TIPO = 'Tipo do lançamento';
export const MENSAGEM_FINANCEIRO_COLUNA_VALOR = 'Valor bruto';
export const MENSAGEM_FINANCEIRO_COLUNA_VENCIMENTO = 'Vencimento';
export const MENSAGEM_FINANCEIRO_COLUNA_STATUS = 'Status';
export const MENSAGEM_FINANCEIRO_COLUNA_ACAO = 'Ação direta';
/** Descrição da tabela para leitores de tela. Aprovado pelo Kaio em 21/11/2026; não aparece na tela. */
export const MENSAGEM_FINANCEIRO_LEGENDA_TABELA = 'Títulos financeiros';
export const MENSAGEM_FINANCEIRO_TABELA_VAZIA = 'Nenhum título neste filtro.';
/** Rótulo de carregamento para leitores de tela (padrão do projeto: "Carregando..."). */
export const MENSAGEM_FINANCEIRO_CARREGANDO = 'Carregando...';

export function mensagemFinanceiroCpf(cpfMascarado: string): string {
  return preencher('CPF: {0}', cpfMascarado);
}

export function mensagemFinanceiroPagoEm(dataStr: string): string {
  return preencher('Pago em {0}', dataStr);
}

export const MENSAGEM_FINANCEIRO_VENCE_HOJE = 'Vence hoje';
export const MENSAGEM_FINANCEIRO_VENCE_AMANHA = 'Vence amanhã';
export function mensagemFinanceiroVenceEm(diasTexto: string): string {
  return preencher('Vence em {0} dias', diasTexto);
}
export function mensagemFinanceiroVencidoHa(diasTexto: string): string {
  return preencher('Vencido há {0} dias', diasTexto);
}
export const MENSAGEM_FINANCEIRO_VENCIDO_UM_DIA = 'Vencido há 1 dia';

/** Selos de situação da linha (protótipo): "Em atraso", "Vence hoje", "Em aberto" e "Pago". */
export const MENSAGEM_FINANCEIRO_STATUS_ATRASADO = 'Em atraso';
export const MENSAGEM_FINANCEIRO_STATUS_VENCE_HOJE = 'Vence hoje';
export const MENSAGEM_FINANCEIRO_STATUS_EM_ABERTO = 'Em aberto';
export const MENSAGEM_FINANCEIRO_STATUS_PAGO = 'Pago';
/** Botão da linha que abre o diálogo de baixa (protótipo: "Registrar pagamento"). */
export const MENSAGEM_FINANCEIRO_ACAO_REGISTRAR_PAGAMENTO = 'Registrar pagamento';

/** Texto do rodapé da tabela (protótipo): a paginação usa o nome "títulos" ao lado do total. */
export const MENSAGEM_FINANCEIRO_RODAPE_ITENS = 'títulos';

// Diálogo de pagamento -------------------------------------------------------
// O protótipo BoFinanceiro não desenha o diálogo; o título e o botão seguem o verbo da linha ("Registrar pagamento").

export const MENSAGEM_FINANCEIRO_DIALOGO_TITULO = 'Registrar pagamento';
export const MENSAGEM_FINANCEIRO_DIALOGO_FORMA = 'Forma de pagamento';
export const MENSAGEM_FINANCEIRO_DIALOGO_CONFIRMAR = 'Confirmar pagamento';
/** Mesmo texto usado pelos outros módulos (fora do aprovado como texto novo: é o botão padrão de cancelar). */
export const MENSAGEM_FINANCEIRO_BOTAO_CANCELAR = 'Cancelar';
export const MENSAGEM_FINANCEIRO_CAIXA_PIX = 'Confirmo a baixa mesmo com o PIX gerado.';
/** Aprovado pelo Kaio em 21/11/2026: aparece sob o campo quando a forma não é escolhida. */
export const MENSAGEM_FINANCEIRO_ERRO_FORMA = 'Escolha a forma de pagamento.';
/** Aprovado pelo Kaio em 21/11/2026: aviso de sucesso depois da baixa. */
export const MENSAGEM_FINANCEIRO_SUCESSO_BAIXA = 'Baixa registrada.';
/**
 * Separador entre origem, cliente e valor no resumo da cobrança do diálogo. Vírgula no lugar do ponto médio (regra do
 * redesign de 11/12/2026: sem "·" nos textos da tela).
 */
export const MENSAGEM_FINANCEIRO_SEPARADOR_RESUMO = ', ';
/**
 * Texto que o servidor manda no 409 da baixa com PIX gerado (ErroPagamentoBaixaComPixGerado). O ProblemDetails não tem
 * código de erro, então o front reconhece a situação por status 409 e por este texto. Não é mostrado como texto próprio:
 * a tela sempre mostra a mensagem do servidor.
 */
export const MENSAGEM_FINANCEIRO_TEXTO_SERVIDOR_PIX_GERADO =
  'Esta cobrança tem um PIX gerado. Dê baixa pela forma PIX ou confirme a baixa por outra forma.';
