/**
 * Textos de tela da área de compras da plataforma (administrador geral: aluguéis, vendas e visão geral).
 * Reexportado por `@/lib/mensagens`.
 *
 * Quando o texto já existe em outro arquivo de mensagens, esta lista REUSA a constante (alias, sem repetir a frase).
 * Os textos de 404 e o de período vindos do servidor ficam com a frase igual à do servidor (ver o teste
 * `mensagensPlataformaCompras.test.ts`). As situações de reserva, locação e veículo NÃO têm texto aqui: vêm dos mapas
 * `ROTULO_STATUS_*` de `@/types/enums` (fonte única do sistema).
 */
import { formatarNumero } from '@/lib/formatters';
import { MENSAGEM_CUSTO_ERRO_INTERVALO, MENSAGEM_CUSTO_PERIODO_APLICAR } from '@/lib/mensagensCustoResultadoFrota';
import {
  MENSAGEM_FROTA_LIMPAR_FILTROS,
  MENSAGEM_FROTA_LISTAGEM_COLUNA_CATEGORIA,
  MENSAGEM_FROTA_TENTAR_NOVAMENTE,
} from '@/lib/mensagensFrota';
import { MENSAGEM_LOCADORAS_ERRO_LISTA } from '@/lib/mensagensPlataformaLocadoras';
import { MENSAGEM_FUNCIONARIOS_ETIQUETA_LOCADORA_DESATIVADA } from '@/lib/mensagensPlataformaUsuarios';
import { PROPOSTA_ROTULO_STATUS } from '@/lib/mensagensProposta';
import { ROTULO_ETAPA, ROTULO_FORMA_PAGAMENTO } from '@/lib/mensagensGestaoVendas';
import type { EstagioDocumentacaoVenda, FormaPagamentoVenda, SituacaoPropostaCompra } from '@/types/plataformaCompras';

// Erros do servidor (404 e período) -------------------------------------------------------------------------------------

/** 404 do detalhe da reserva e erro do campo "Código" (igual a ConstantsMessage.ErroReservaNaoEncontrada). */
export const MENSAGEM_COMPRAS_ERRO_RESERVA_NAO_ENCONTRADA = 'A reserva não foi encontrada.';
/** 404 do detalhe da locação (igual a ConstantsMessage.ErroLocacaoNaoEncontrada). */
export const MENSAGEM_COMPRAS_ERRO_LOCACAO_NAO_ENCONTRADA = 'A locação informada não foi encontrada.';
/** 404 do detalhe da venda (igual a ConstantsMessage.ErroVendaNaoEncontrada). */
export const MENSAGEM_COMPRAS_ERRO_VENDA_NAO_ENCONTRADA = 'Venda não encontrada.';
/** 404 do detalhe da proposta (igual a ConstantsMessage.ErroPropostaNaoEncontrada). */
export const MENSAGEM_COMPRAS_ERRO_PROPOSTA_NAO_ENCONTRADA = 'Proposta de compra não encontrada.';
/** Período com só uma das datas (igual a ConstantsMessage.ErroPeriodoFinanceiroIncompleto). */
export const MENSAGEM_COMPRAS_ERRO_PERIODO_INCOMPLETO =
  'Informe a data inicial e a final do período, ou deixe as duas em branco.';
/** Data inicial depois da final: a frase já existe em mensagensCustoResultadoFrota (igual ao servidor). */
export const MENSAGEM_COMPRAS_ERRO_PERIODO_INTERVALO = MENSAGEM_CUSTO_ERRO_INTERVALO;
/** Período acima de 12 meses (igual a ConstantsMessage.ErroPlataformaPeriodoLimite; `{0}` é o número de meses). */
export function mensagemComprasPeriodoLimite(meses: number): string {
  return `O período não pode passar de ${meses} meses.`;
}

// Menu, títulos e abas --------------------------------------------------------------------------------------------------

export const MENSAGEM_COMPRAS_MENU_VISAO = 'Visão da plataforma';
export const MENSAGEM_COMPRAS_MENU_ALUGUEIS = 'Aluguéis das locadoras';
export const MENSAGEM_COMPRAS_MENU_VENDAS = 'Vendas das locadoras';
/** Subtítulo das três telas. */
export const MENSAGEM_COMPRAS_SUBTITULO = 'Consulta de todas as locadoras. Nenhum dado de cliente é exibido.';

export const MENSAGEM_COMPRAS_ABA_RESERVAS = 'Reservas';
export const MENSAGEM_COMPRAS_ABA_LOCACOES = 'Locações';
export const MENSAGEM_COMPRAS_ABA_VENDAS = 'Vendas';
export const MENSAGEM_COMPRAS_ABA_PROPOSTAS = 'Propostas de compra';

// Filtros e período -----------------------------------------------------------------------------------------------------

export const MENSAGEM_COMPRAS_FILTRO_LOCADORA = 'Locadora';
export const MENSAGEM_COMPRAS_FILTRO_LOCADORA_TODAS = 'Todas as locadoras';
/** Opção do filtro de locadora quando o endereço aponta para uma locadora que não está na lista; `id` é o número dela. */
export function mensagemComprasLocadoraForaDaLista(id: number): string {
  return `Locadora nº ${id}`;
}
export const MENSAGEM_COMPRAS_FILTRO_SITUACAO = 'Situação';
export const MENSAGEM_COMPRAS_FILTRO_SITUACAO_TODAS = 'Todas as situações';
export const MENSAGEM_COMPRAS_FILTRO_FORMA = 'Forma de pagamento';
export const MENSAGEM_COMPRAS_FILTRO_FORMA_TODAS = 'Todas as formas';
export const MENSAGEM_COMPRAS_FILTRO_ESTAGIO = 'Estágio da documentação';
export const MENSAGEM_COMPRAS_FILTRO_ESTAGIO_TODOS = 'Todos os estágios';
export const MENSAGEM_COMPRAS_PERIODO_DE = 'De';
export const MENSAGEM_COMPRAS_PERIODO_ATE = 'Até';
/** Botão do período (texto já existente, reaproveitado). */
export const MENSAGEM_COMPRAS_PERIODO_APLICAR = MENSAGEM_CUSTO_PERIODO_APLICAR;
/** Botão Limpar filtros (texto já existente, reaproveitado). */
export const MENSAGEM_COMPRAS_LIMPAR_FILTROS = MENSAGEM_FROTA_LIMPAR_FILTROS;
export const MENSAGEM_COMPRAS_SEM_PERIODO = 'Sem período: todos os registros.';
/** Linha do período aplicado; `de` e `ate` já vêm formatados como dd/MM/aaaa. */
export function mensagemComprasPeriodoAplicado(de: string, ate: string): string {
  return `Período de ${de} até ${ate}.`;
}

/** Situações da locação no filtro: EM_ANDAMENTO inclui as atrasadas. */
export const MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO = 'Em andamento (com as atrasadas)';
export const MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ATRASADAS = 'Atrasadas';

// Abrir por código ----------------------------------------------------------------------------------------------------------

export const MENSAGEM_COMPRAS_CODIGO_RESERVA = 'Abrir reserva pelo código';
export const MENSAGEM_COMPRAS_CODIGO_LOCACAO = 'Abrir locação pelo número';
export const MENSAGEM_COMPRAS_CODIGO_VENDA = 'Abrir venda pelo número';
export const MENSAGEM_COMPRAS_CODIGO_PROPOSTA = 'Abrir proposta pelo número';
export const MENSAGEM_COMPRAS_ABRIR = 'Abrir';
/** Exemplo mostrado no campo de reserva. */
export const MENSAGEM_COMPRAS_CODIGO_EXEMPLO = 'AV-00123';
/** Erro de formato junto ao campo da reserva (aceita AV-00123 ou só o número). */
export const MENSAGEM_COMPRAS_CODIGO_ERRO_RESERVA = 'Informe o código no formato AV-00123 ou apenas o número.';
/** Erro de formato junto ao campo das demais abas (só o número). */
export const MENSAGEM_COMPRAS_CODIGO_ERRO_NUMERO = 'Informe apenas o número.';

// Tabelas, totais e avisos ------------------------------------------------------------------------------------------------

/** Etiqueta da locadora desativada (texto já existente, reaproveitado). */
export const MENSAGEM_COMPRAS_ETIQUETA_LOCADORA_DESATIVADA = MENSAGEM_FUNCIONARIOS_ETIQUETA_LOCADORA_DESATIVADA;

export const MENSAGEM_COMPRAS_COLUNA_CODIGO = 'Código';
export const MENSAGEM_COMPRAS_COLUNA_NUMERO = 'Nº';
export const MENSAGEM_COMPRAS_COLUNA_LOCADORA = 'Locadora';
export const MENSAGEM_COMPRAS_COLUNA_VEICULO = 'Veículo';
export const MENSAGEM_COMPRAS_COLUNA_RESERVA_ORIGEM = 'Reserva de origem';
export const MENSAGEM_COMPRAS_DATA_RESERVA = 'Data da reserva';
export const MENSAGEM_COMPRAS_COLUNA_RETIRADA_PREVISTA = 'Retirada prevista';
export const MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA = 'Devolução prevista';
export const MENSAGEM_COMPRAS_COLUNA_RETIRADA = 'Retirada';
export const MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_EFETIVA = 'Devolução efetiva';
export const MENSAGEM_COMPRAS_COLUNA_DIARIAS = 'Diárias';
export const MENSAGEM_COMPRAS_COLUNA_SITUACAO = 'Situação';
export const MENSAGEM_COMPRAS_COLUNA_VALOR_ESTIMADO = 'Valor estimado';
export const MENSAGEM_COMPRAS_COLUNA_DIARIA = 'Diária';
export const MENSAGEM_COMPRAS_COLUNA_VALOR_TOTAL = 'Valor total';
export const MENSAGEM_COMPRAS_COLUNA_DATA_VENDA = 'Data da venda';
export const MENSAGEM_COMPRAS_COLUNA_FORMA = 'Forma';
export const MENSAGEM_COMPRAS_COLUNA_DOCUMENTACAO = 'Documentação';
/** Coluna do valor da venda na lista de vendas (protótipo aprovado em 11/12/2026; antes: "Valor da venda"). */
export const MENSAGEM_COMPRAS_COLUNA_VALOR_VENDA = 'Valor total';
/** Valor de locação ainda não apurado (o total é nulo enquanto a locação está aberta). Protótipo, 11/12/2026. */
export const MENSAGEM_COMPRAS_VALOR_EM_ABERTO = 'Em aberto';
/** Código de linha das listas de locação, venda e proposta: "nº 972" (protótipo, 11/12/2026). */
export function mensagemComprasNumeroCodigo(numero: number): string {
  return `nº ${numero}`;
}
/** Nome acessível do indicador de documentação da venda: "Estágio 2 de 3" (protótipo: "Estágio 2 de 4"; a API tem 3 estágios). */
export function mensagemComprasEstagio(atual: number, total: number): string {
  return `Estágio ${atual} de ${total}`;
}
export const MENSAGEM_COMPRAS_COLUNA_DATA_PROPOSTA = 'Data da proposta';
export const MENSAGEM_COMPRAS_COLUNA_VALOR_VEICULO = 'Valor do veículo';
export const MENSAGEM_COMPRAS_COLUNA_ENTRADA = 'Entrada';
export const MENSAGEM_COMPRAS_COLUNA_PARCELAS = 'Parcelas';

/** Célula de parcelas: "48x de R$ 890,00" (o valor já vem formatado de `formatarMoeda`). */
export function mensagemComprasParcelas(numero: number, valorFormatado: string): string {
  return `${numero}x de ${valorFormatado}`;
}

/** Tipo de item contado nas listas de compras. Uma fonte só: singular e plural de cada palavra. */
export type ItemComprasContado = 'reserva' | 'locacao' | 'venda' | 'proposta';

const NOMES_ITENS_COMPRAS: Readonly<Record<ItemComprasContado, { singular: string; plural: string }>> = {
  reserva: { singular: 'reserva', plural: 'reservas' },
  locacao: { singular: 'locação', plural: 'locações' },
  venda: { singular: 'venda', plural: 'vendas' },
  proposta: { singular: 'proposta', plural: 'propostas' },
};

/** Nome do item conforme a quantidade: singular para um, plural nos demais (inclusive zero). */
export function mensagemComprasNomeItens(item: ItemComprasContado, total: number): string {
  const nomes = NOMES_ITENS_COMPRAS[item];
  return total === 1 ? nomes.singular : nomes.plural;
}

/** Total da lista com o número: "1 reserva", "137 reservas", "0 reservas". */
export function mensagemComprasRodapeItens(item: ItemComprasContado, total: number): string {
  return `${formatarNumero(total)} ${mensagemComprasNomeItens(item, total)}`;
}

export const MENSAGEM_COMPRAS_AVISO_LIMITE =
  'Mostrando as 100 mais recentes. Use as datas ou os filtros para refinar.';

export const MENSAGEM_COMPRAS_VAZIO_RESERVAS = 'Nenhuma reserva encontrada.';
export const MENSAGEM_COMPRAS_VAZIO_RESERVAS_COM_FILTRO = 'Nenhuma reserva encontrada com esses filtros.';
export const MENSAGEM_COMPRAS_VAZIO_LOCACOES = 'Nenhuma locação encontrada.';
export const MENSAGEM_COMPRAS_VAZIO_LOCACOES_COM_FILTRO = 'Nenhuma locação encontrada com esses filtros.';
export const MENSAGEM_COMPRAS_VAZIO_VENDAS = 'Nenhuma venda encontrada.';
export const MENSAGEM_COMPRAS_VAZIO_VENDAS_COM_FILTRO = 'Nenhuma venda encontrada com esses filtros.';
export const MENSAGEM_COMPRAS_VAZIO_PROPOSTAS = 'Nenhuma proposta encontrada.';
export const MENSAGEM_COMPRAS_VAZIO_PROPOSTAS_COM_FILTRO = 'Nenhuma proposta encontrada com esses filtros.';

export const MENSAGEM_COMPRAS_ERRO_RESERVAS = 'Não foi possível carregar as reservas.';
export const MENSAGEM_COMPRAS_ERRO_LOCACOES = 'Não foi possível carregar as locações.';
export const MENSAGEM_COMPRAS_ERRO_VENDAS = 'Não foi possível carregar as vendas.';
export const MENSAGEM_COMPRAS_ERRO_PROPOSTAS = 'Não foi possível carregar as propostas.';
/** Título do erro da gaveta de detalhe (um registro só, no singular). */
export const MENSAGEM_COMPRAS_ERRO_GAVETA_RESERVA = 'Não foi possível carregar a reserva.';
export const MENSAGEM_COMPRAS_ERRO_GAVETA_LOCACAO = 'Não foi possível carregar a locação.';
export const MENSAGEM_COMPRAS_ERRO_GAVETA_VENDA = 'Não foi possível carregar a venda.';
export const MENSAGEM_COMPRAS_ERRO_GAVETA_PROPOSTA = 'Não foi possível carregar a proposta.';
/** Botão do estado de erro (texto já existente, reaproveitado). */
export const MENSAGEM_COMPRAS_TENTAR_NOVAMENTE = MENSAGEM_FROTA_TENTAR_NOVAMENTE;
/** Erro do filtro de locadoras (texto já existente na fatia 2, reaproveitado). */
export const MENSAGEM_COMPRAS_ERRO_FILTRO_LOCADORAS = MENSAGEM_LOCADORAS_ERRO_LISTA;
/** Aviso do filtro quando há mais locadoras que o limite da resposta (por nome). */
export const mensagemComprasAvisoCorteLocadoras = (limite: number): string =>
  `O filtro mostra só as ${limite} primeiras locadoras, por nome.`;

// Rótulos de situação: os de reserva, locação e veículo vêm de `ROTULO_STATUS_*` (@/types/enums). Aqui ficam só os de
// venda e proposta, que já existiam no front.

export const ROTULO_COMPRAS_ESTAGIO_VENDA: Readonly<Record<EstagioDocumentacaoVenda, string>> = {
  PENDENTE: ROTULO_ETAPA.DOCUMENTACAO_PENDENTE,
  EM_TRANSFERENCIA: ROTULO_ETAPA.EM_TRANSFERENCIA,
  CONCLUIDA: ROTULO_ETAPA.CONCLUIDA,
};

export const ROTULO_COMPRAS_FORMA_VENDA: Readonly<Record<FormaPagamentoVenda, string>> = ROTULO_FORMA_PAGAMENTO;

export const ROTULO_COMPRAS_SITUACAO_PROPOSTA: Readonly<Record<SituacaoPropostaCompra, string>> = PROPOSTA_ROTULO_STATUS;

// Gaveta de detalhe ---------------------------------------------------------------------------------------------------------

export function mensagemComprasGavetaReserva(codigo: string): string {
  return `Reserva ${codigo}`;
}
export function mensagemComprasGavetaLocacao(numero: number): string {
  return `Locação nº ${numero}`;
}
export function mensagemComprasGavetaVenda(numero: number): string {
  return `Venda nº ${numero}`;
}
export function mensagemComprasGavetaProposta(numero: number): string {
  return `Proposta nº ${numero}`;
}
/** Campo "Locação originada" da reserva: "Nº 12 (Em andamento)". A situação é o rótulo do mapa de locação. */
export function mensagemComprasLocacaoOriginada(numero: number, situacao: string): string {
  return `${MENSAGEM_COMPRAS_COLUNA_NUMERO} ${numero} (${situacao})`;
}

export const MENSAGEM_COMPRAS_CAMPO_PLACA = 'Placa';
export const MENSAGEM_COMPRAS_CAMPO_ANO_MODELO = 'Ano do modelo';
export const MENSAGEM_COMPRAS_CAMPO_COR = 'Cor';
/** Campo "Categoria" do veículo (texto já existente na frota, reaproveitado). */
export const MENSAGEM_COMPRAS_CAMPO_CATEGORIA = MENSAGEM_FROTA_LISTAGEM_COLUNA_CATEGORIA;
export const MENSAGEM_COMPRAS_CAMPO_KM_SAIDA = 'Km de saída';
export const MENSAGEM_COMPRAS_CAMPO_KM_CHEGADA = 'Km de chegada';
export const MENSAGEM_COMPRAS_CAMPO_SITUACAO_VEICULO = 'Situação do veículo';
export const MENSAGEM_COMPRAS_CAMPO_LOCACAO_ORIGINADA = 'Locação originada';
export const MENSAGEM_COMPRAS_CAMPO_ULTIMA_PARCELA = 'Última parcela';
/** Campo "Data da reserva" da gaveta usa o mesmo texto da coluna: a constante é a mesma. */
export const MENSAGEM_COMPRAS_CAMPO_DATA_RESERVA = MENSAGEM_COMPRAS_DATA_RESERVA;
export const MENSAGEM_COMPRAS_GAVETA_FECHAR = 'Fechar detalhe';
/** Primeira seção da gaveta (dados de UM registro). Enquanto carrega, o título da gaveta é o nome da aba. */
export const MENSAGEM_COMPRAS_GAVETA_DADOS_RESERVA = 'Dados da reserva';
export const MENSAGEM_COMPRAS_GAVETA_DADOS_LOCACAO = 'Dados da locação';
export const MENSAGEM_COMPRAS_GAVETA_DADOS_VENDA = 'Dados da venda';
export const MENSAGEM_COMPRAS_GAVETA_DADOS_PROPOSTA = 'Dados da proposta';

// Visão da plataforma -----------------------------------------------------------------------------------------------------

export const MENSAGEM_COMPRAS_VISAO_AGORA = 'Agora';
export const MENSAGEM_COMPRAS_VISAO_NO_PERIODO = 'No período';
export const MENSAGEM_COMPRAS_VISAO_AGORA_SEM_PERIODO = 'Esta parte não depende do período.';
export const MENSAGEM_COMPRAS_VISAO_LOCADORAS_ATIVAS = 'Locadoras ativas';
export const MENSAGEM_COMPRAS_VISAO_LOCADORAS_DESATIVADAS = 'Locadoras desativadas';
export const MENSAGEM_COMPRAS_VISAO_VEICULOS_SITUACAO = 'Veículos por situação';
export const MENSAGEM_COMPRAS_VISAO_RESERVAS_ANDAMENTO = 'Reservas em andamento';
export const MENSAGEM_COMPRAS_VISAO_LOCACOES_ANDAMENTO = 'Locações em andamento';
export const MENSAGEM_COMPRAS_VISAO_LOCACOES_ATRASADAS = 'das quais atrasadas';
export const MENSAGEM_COMPRAS_VISAO_PROPOSTAS_AGUARDANDO = 'Propostas aguardando resposta';
export const MENSAGEM_COMPRAS_VISAO_RESERVAS_FEITAS = 'Reservas feitas';
export const MENSAGEM_COMPRAS_VISAO_LOCACOES_INICIADAS = 'Locações iniciadas';
export const MENSAGEM_COMPRAS_VISAO_VENDAS_FEITAS = 'Vendas feitas';
export const MENSAGEM_COMPRAS_VISAO_PROPOSTAS_RECEBIDAS = 'Propostas recebidas';
export const MENSAGEM_COMPRAS_VISAO_TOTAL = 'Total';
export const MENSAGEM_COMPRAS_VISAO_VER_LOCADORAS = 'Ver locadoras';
export const MENSAGEM_COMPRAS_VISAO_VER_RESERVAS = 'Ver reservas';
export const MENSAGEM_COMPRAS_VISAO_VER_LOCACOES = 'Ver locações';
export const MENSAGEM_COMPRAS_VISAO_VER_VENDAS = 'Ver vendas';
export const MENSAGEM_COMPRAS_VISAO_VER_PROPOSTAS = 'Ver propostas';
export const MENSAGEM_COMPRAS_VISAO_ERRO = 'Não foi possível carregar a visão da plataforma.';
