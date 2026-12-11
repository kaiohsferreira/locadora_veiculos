/**
 * Textos fixos da gestão de vendas e negociações (P6-FE-03; redesign de 11/12/2026, protótipo BoVendas). As mensagens de
 * erro do servidor chegam prontas (ErroApi) e são exibidas por `obterMensagemErro`.
 */
import { formatarNumero } from '@/lib/formatters';
import type { EtapaNegociacao, FormaPagamentoVenda, StatusDocumentacaoVenda } from '@/types/gestaoVendas';

export const GESTAO_VENDAS_TITULO_DOCUMENTO = 'Vendas e negociações';
export const GESTAO_VENDAS_TITULO = 'Vendas';
export const GESTAO_VENDAS_SUBTITULO = 'Acompanhamento das propostas de compra, das vendas efetivadas e da transferência de propriedade.';

/**
 * Frase de resumo no topo (protótipo): "7 negociações em aberto, com R$ 718.500,00 em pipeline. 2 estão com documentação
 * em andamento e 6 vendas foram efetivadas no mês." Os números e os substantivos saem separados, para o negrito do
 * protótipo cobrir número e substantivo.
 */
export const GESTAO_VENDAS_RESUMO_EM_ABERTO = 'em aberto, com';
export const GESTAO_VENDAS_RESUMO_PIPELINE = 'em pipeline.';
export const GESTAO_VENDAS_RESUMO_E = 'e';
export const GESTAO_VENDAS_RESUMO_NO_MES = 'no mês.';
export const GESTAO_VENDAS_ERRO_RESUMO = 'Não foi possível carregar os totais.';

/** "negociação" ou "negociações", conforme o número. */
export function textoResumoNegociacoes(quantidade: number): string {
  return quantidade === 1 ? 'negociação' : 'negociações';
}

/** "está com documentação em andamento" ou "estão com documentação em andamento". */
export function textoResumoEmTransferencia(quantidade: number): string {
  return quantidade === 1 ? 'está com documentação em andamento' : 'estão com documentação em andamento';
}

/** "venda" ou "vendas", conforme o número. */
export function textoResumoVendas(quantidade: number): string {
  return quantidade === 1 ? 'venda' : 'vendas';
}

/** "foi efetivada" ou "foram efetivadas", conforme o número. */
export function textoResumoEfetivadas(quantidade: number): string {
  return quantidade === 1 ? 'foi efetivada' : 'foram efetivadas';
}

/** Nome acessível da barra de etapas: "Etapa 2 de 4" (lido pelo leitor de tela; a barra é uma imagem). */
export function textoEtapaDe(posicao: number, total: number): string {
  return `Etapa ${posicao} de ${total}`;
}

/** Frase de apoio embaixo do indicador de etapas, fixa por estágio (protótipo). */
export const APOIO_ETAPA: Readonly<Record<EtapaNegociacao, string>> = {
  PROPOSTA_ENVIADA: 'Proposta enviada',
  DOCUMENTACAO_PENDENTE: 'Aguardando emissão ATPV-e',
  EM_TRANSFERENCIA: 'Em cartório / Detran',
  CONCLUIDA: 'Transferência concluída',
};

/** Selo ao lado do título, com o trimestre da data do navegador: "Q4 Operacional" (N3). */
export function textoSeloOperacional(trimestre: 1 | 2 | 3 | 4): string {
  return `Q${trimestre} Operacional`;
}

const GESTAO_VENDAS_ESTOQUE_SEM_NOME = 'Status do estoque:';

/** Rótulo do rodapé: "Status Rota Sul Locadora:"; sem o nome da locadora na sessão, "Status do estoque:" (N5). */
export function rotuloEstoqueComercial(nomeFantasia: string | undefined): string {
  const nome = nomeFantasia?.trim();
  return nome ? `Status ${nome}:` : GESTAO_VENDAS_ESTOQUE_SEM_NOME;
}

/** "1 unidade em estoque comercial", "0 unidades em estoque comercial", "1.234 unidades em estoque comercial" (N5). */
export function textoEstoqueComercial(quantidade: number): string {
  return `${formatarNumero(quantidade)} ${quantidade === 1 ? 'unidade' : 'unidades'} em estoque comercial`;
}

/** Grupo de abas por etapa (protótipo): nome acessível do grupo e a aba "Todas". */
export const GESTAO_VENDAS_FILTRO_ETAPA = 'Filtrar por etapa';
export const GESTAO_VENDAS_FILTRO_TODAS = 'Todas';
/** Abas por etapa, na ordem do processo (protótipo). */
export const ROTULO_ABA_ETAPA: Readonly<Record<EtapaNegociacao, string>> = {
  PROPOSTA_ENVIADA: 'Aguardando efetivação',
  DOCUMENTACAO_PENDENTE: 'Aguardando ATPV-e',
  EM_TRANSFERENCIA: 'Em cartório / Detran',
  CONCLUIDA: 'Transferência concluída',
};
/** Texto visível da aba com a contagem entre parênteses ("Todas (7)"); sem contagem, só o nome. */
export function textoAbaComContagem(rotulo: string, quantidade: number | undefined): string {
  return quantidade === undefined ? rotulo : `${rotulo} (${formatarNumero(quantidade)})`;
}
export const GESTAO_VENDAS_LINHAS_POR_PAGINA = 'Linhas por página:';
export const GESTAO_VENDAS_RODAPE_ITENS = 'negociações';

export const GESTAO_VENDAS_COLUNA_VEICULO = 'Veículo e detalhes';
export const GESTAO_VENDAS_COLUNA_CLIENTE = 'Cliente';
export const GESTAO_VENDAS_COLUNA_VENDEDOR = 'Vendedor';
export const GESTAO_VENDAS_COLUNA_VALOR = 'Valor e condições';
export const GESTAO_VENDAS_COLUNA_PAGAMENTO = 'Pagamento';
export const GESTAO_VENDAS_COLUNA_ETAPA = 'Etapa da documentação';
/** Coluna da data da proposta: o protótipo não a desenha, e ela segue na tabela (dado que a tela já mostrava). */
export const GESTAO_VENDAS_COLUNA_DATA = 'Data da proposta';
export const GESTAO_VENDAS_COLUNA_ACOES = 'Ações';
export const GESTAO_VENDAS_LEGENDA_TABELA = 'Negociações de seminovos';
export const GESTAO_VENDAS_SEM_VENDEDOR = 'Aguardando venda';
export const GESTAO_VENDAS_ROTULO_CPF = 'CPF:';

export const GESTAO_VENDAS_BOTAO_EFETIVAR = 'Efetivar venda';
export const GESTAO_VENDAS_JANELA_TITULO = 'Efetivar venda';
export const GESTAO_VENDAS_JANELA_DESCRICAO = 'A venda usa o cliente e o valor da proposta. O veículo passa a VENDIDO e as outras propostas dele são recusadas.';
export const GESTAO_VENDAS_JANELA_ROTULO_VEICULO = 'Veículo';
export const GESTAO_VENDAS_JANELA_ROTULO_CLIENTE = 'Cliente';
export const GESTAO_VENDAS_JANELA_ROTULO_VALOR = 'Valor';
export const GESTAO_VENDAS_JANELA_ROTULO_PROPOSTA = 'Proposta';
export const GESTAO_VENDAS_ROTULO_FORMA = 'Forma de pagamento';
export const GESTAO_VENDAS_ROTULO_NOTA = 'Número da nota fiscal (opcional)';
export const GESTAO_VENDAS_ERRO_FORMA = 'Escolha a forma de pagamento.';
export const GESTAO_VENDAS_ERRO_NOTA = 'O número da nota fiscal deve ter no máximo 20 caracteres.';
export const GESTAO_VENDAS_BOTAO_CANCELAR = 'Cancelar';
export const GESTAO_VENDAS_BOTAO_CONFIRMAR = 'Confirmar venda';
export const GESTAO_VENDAS_SUCESSO_EFETIVAR = 'Venda efetivada. A documentação começa como pendente.';
export const GESTAO_VENDAS_SUCESSO_DOCUMENTACAO = 'Estágio da documentação atualizado.';
export const GESTAO_VENDAS_CONCLUSAO_DESCRICAO = 'A conclusão é definitiva: o estágio da documentação não volta atrás.';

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

/** Texto do botão que avança a documentação para o estágio informado (verbo do que acontece, como no DESIGN.md). */
export const ROTULO_AVANCAR_DOCUMENTACAO: Readonly<Record<Exclude<StatusDocumentacaoVenda, 'PENDENTE'>, string>> = {
  EM_TRANSFERENCIA: 'Iniciar transferência',
  CONCLUIDA: 'Concluir transferência',
};

/** Menu de três pontos de cada linha (N2): dica do botão, itens e textos acessíveis. */
export const GESTAO_VENDAS_MENU_DICA = 'Mais ações';
export const GESTAO_VENDAS_MENU_DETALHES = 'Ver detalhes da negociação';
/** Botão da equipe da plataforma (só consulta) no lugar das ações: abre a janela de leitura da linha. */
export const GESTAO_VENDAS_VER_DETALHE = 'Ver detalhe';
export const GESTAO_VENDAS_MENU_VEICULO = 'Abrir cadastro do veículo';
/** Quem não edita o veículo: o mesmo item abre o cadastro em modo leitura. */
export const GESTAO_VENDAS_MENU_VEICULO_LEITURA = 'Ver cadastro do veículo';

/** Nome acessível do botão de três pontos de uma linha: "Mais ações da negociação: Jeep Renegade, João Pereira". */
export function textoBotaoMenuLinha(marca: string, modelo: string, cliente: string): string {
  return `Mais ações da negociação: ${marca} ${modelo}, ${cliente}`;
}

/** Nome acessível do menu aberto de uma linha: "Ações da negociação de Jeep Renegade". */
export function textoMenuLinha(marca: string, modelo: string): string {
  return `Ações da negociação de ${marca} ${modelo}`;
}

/** Janela "Detalhes da negociação" (N2): só leitura, com os dados que a linha já tem. */
export const GESTAO_VENDAS_DETALHE_TITULO = 'Detalhes da negociação';
export const GESTAO_VENDAS_DETALHE_DESCRICAO = 'Consulta só de leitura, com os dados desta linha da lista.';
export const GESTAO_VENDAS_DETALHE_PLACA = 'Placa';
export const GESTAO_VENDAS_DETALHE_ANO = 'Ano';
export const GESTAO_VENDAS_DETALHE_COR = 'Cor';
export const GESTAO_VENDAS_DETALHE_CPF = 'CPF';
export const GESTAO_VENDAS_DETALHE_ENTRADA = 'Entrada';
export const GESTAO_VENDAS_DETALHE_PARCELAS = 'Parcelas';
export const GESTAO_VENDAS_DETALHE_NOTA = 'Nota fiscal';
export const GESTAO_VENDAS_DETALHE_DATA_PROPOSTA = 'Data da proposta';
export const GESTAO_VENDAS_DETALHE_DATA_VENDA = 'Data da venda';
export const GESTAO_VENDAS_DETALHE_ETAPA = 'Etapa';

/** Nome acessível do botão "Efetivar venda" de uma linha (o veículo e o cliente identificam a proposta). */
export function textoBotaoEfetivarLinha(marca: string, modelo: string, cliente: string): string {
  return `${GESTAO_VENDAS_BOTAO_EFETIVAR}: ${marca} ${modelo}, ${cliente}`;
}

/** Nome acessível do botão de avanço da documentação de uma linha: "Iniciar transferência: Jeep Renegade, João Pereira". */
export function textoBotaoAvancarLinha(rotulo: string, marca: string, modelo: string, cliente: string): string {
  return `${rotulo}: ${marca} ${modelo}, ${cliente}`;
}

/** "Entrada R$ 31.350,00" (texto do servidor). */
export function textoEntrada(valorEntradaStr: string): string {
  return `Entrada ${valorEntradaStr}`;
}

/** "48x de R$ 1.523,95" (parcelas da proposta). */
export function textoParcelas(numeroParcelas: number, valorParcelaStr: string): string {
  return `${numeroParcelas}x de ${valorParcelaStr}`;
}
