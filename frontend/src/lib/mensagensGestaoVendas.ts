/**
 * Textos fixos da gestão de vendas e negociações (P6-FE-03, desenho 17). As mensagens de erro do servidor chegam prontas
 * (ErroApi) e são exibidas por `obterMensagemErro`.
 */
import type { EtapaNegociacao, FormaPagamentoVenda, StatusDocumentacaoVenda } from '@/types/gestaoVendas';

export const GESTAO_VENDAS_TITULO_DOCUMENTO = 'Vendas e negociações';
export const GESTAO_VENDAS_TITULO = 'Vendas';
export const GESTAO_VENDAS_SUBTITULO = 'Acompanhamento das propostas de compra, das vendas efetivadas e da transferência de propriedade.';
export const GESTAO_VENDAS_TRILHA: readonly string[] = ['Comercial', 'Desmobilização de ativos', 'Vendas de seminovos'];

export const GESTAO_VENDAS_CARTAO_PROPOSTAS = 'Propostas em aberto';
export const GESTAO_VENDAS_CARTAO_PROPOSTAS_DETALHE = 'em pipeline';
export const GESTAO_VENDAS_CARTAO_TRANSFERENCIA = 'Em transferência';
export const GESTAO_VENDAS_CARTAO_TRANSFERENCIA_DETALHE = 'documentação em andamento';
export const GESTAO_VENDAS_CARTAO_MES = 'Vendas no mês';
export const GESTAO_VENDAS_CARTAO_MES_DETALHE = 'vendas efetivadas';

export const GESTAO_VENDAS_FILTRO_ETAPA = 'Etapa';
export const GESTAO_VENDAS_FILTRO_TODAS = 'Todas';
export const GESTAO_VENDAS_LINHAS_POR_PAGINA = 'Linhas por página:';
export const GESTAO_VENDAS_RODAPE_ITENS = 'negociações';

export const GESTAO_VENDAS_COLUNA_VEICULO = 'Veículo & detalhes';
export const GESTAO_VENDAS_COLUNA_CLIENTE = 'Cliente';
export const GESTAO_VENDAS_COLUNA_VENDEDOR = 'Vendedor';
export const GESTAO_VENDAS_COLUNA_VALOR = 'Valor & condições';
export const GESTAO_VENDAS_COLUNA_PAGAMENTO = 'Pagamento';
export const GESTAO_VENDAS_COLUNA_ETAPA = 'Etapa';
export const GESTAO_VENDAS_COLUNA_ACOES = 'Ações';
export const GESTAO_VENDAS_LEGENDA_TABELA = 'Negociações de seminovos';
export const GESTAO_VENDAS_SEM_VENDEDOR = 'Aguardando venda';

export const GESTAO_VENDAS_BOTAO_EFETIVAR = 'Efetivar venda';
export const GESTAO_VENDAS_JANELA_TITULO = 'Efetivar venda';
export const GESTAO_VENDAS_JANELA_DESCRICAO = 'A venda usa o cliente e o valor da proposta. O veículo passa a VENDIDO e as outras propostas dele são recusadas.';
export const GESTAO_VENDAS_ROTULO_FORMA = 'Forma de pagamento';
export const GESTAO_VENDAS_ROTULO_NOTA = 'Número da nota fiscal (opcional)';
export const GESTAO_VENDAS_ERRO_NOTA = 'O número da nota fiscal deve ter no máximo 20 caracteres.';
export const GESTAO_VENDAS_BOTAO_CANCELAR = 'Cancelar';
export const GESTAO_VENDAS_BOTAO_CONFIRMAR = 'Confirmar venda';
export const GESTAO_VENDAS_SUCESSO_EFETIVAR = 'Venda efetivada. A documentação começa como pendente.';
export const GESTAO_VENDAS_SUCESSO_DOCUMENTACAO = 'Estágio da documentação atualizado.';

export const GESTAO_VENDAS_VAZIO_TITULO = 'Nenhuma negociação ainda';
export const GESTAO_VENDAS_VAZIO_TEXTO = 'As propostas enviadas pelos clientes no catálogo de seminovos aparecem aqui.';
export const GESTAO_VENDAS_VAZIO_FILTRO_TITULO = 'Nenhuma negociação nesta etapa';
export const GESTAO_VENDAS_VER_TODAS = 'Ver todas';
export const GESTAO_VENDAS_ERRO_LISTA = 'Não foi possível carregar as negociações.';

export const ROTULO_ETAPA: Readonly<Record<EtapaNegociacao, string>> = {
  PROPOSTA_ENVIADA: 'Proposta enviada',
  DOCUMENTACAO_PENDENTE: 'Documentação pendente',
  EM_TRANSFERENCIA: 'Em transferência',
  CONCLUIDA: 'Concluída',
};

export const ROTULO_FORMA_PAGAMENTO: Readonly<Record<FormaPagamentoVenda, string>> = {
  A_VISTA: 'À vista',
  FINANCIAMENTO: 'Financiamento',
  CONSORCIO: 'Consórcio',
};

/** Texto do botão que avança a documentação para o estágio informado. */
export const ROTULO_AVANCAR_DOCUMENTACAO: Readonly<Record<Exclude<StatusDocumentacaoVenda, 'PENDENTE'>, string>> = {
  EM_TRANSFERENCIA: 'Iniciar transferência',
  CONCLUIDA: 'Concluir transferência',
};

/** "Entrada R$ 31.350,00" (texto do servidor). */
export function textoEntrada(valorEntradaStr: string): string {
  return `Entrada ${valorEntradaStr}`;
}

/** "48x de R$ 1.523,95" (parcelas da proposta). */
export function textoParcelas(numeroParcelas: number, valorParcelaStr: string): string {
  return `${numeroParcelas}x de ${valorParcelaStr}`;
}
