/**
 * Textos da tela Manutenção da Frota (P8-FE-01, tela 14, desenho 14_back_office_manuten_o_da_frota). Reexportados por
 * `@/lib/mensagens`.
 *
 * Redesign v2 (11/12/2026): os textos do protótipo `BoManutencao.html` estão aprovados pelo Kaio. Títulos em frase, sem
 * "&", "·" e caixa alta. Os nomes das constantes ficam iguais; só os valores mudaram, e as que o protótipo tirou ficam
 * exportadas (sem uso na tela) até a limpeza final.
 *
 * Os números (quantidades, km) entram já formatados pelo chamador, com `@/lib/formatters`.
 */

/** Substitui {0}, {1}... pelos valores, na ordem. */
function preencher(modelo: string, ...valores: string[]): string {
  return modelo.replace(/\{(\d+)\}/g, (marca, indice: string) => valores[Number(indice)] ?? marca);
}

// Cabeçalho ------------------------------------------------------------------

export const MENSAGEM_MANUTENCAO_TITULO = 'Manutenção da frota';
/** Sem uso desde o redesign v2: o protótipo não tem trilha nesta tela. */
/** Sem uso desde o redesign v2: o protótipo não tem trilha nesta tela. */
export const MENSAGEM_MANUTENCAO_DESCRICAO =
  'Alertas de revisão por quilometragem e controle das ordens de manutenção da frota.';
/** Botão do cabeçalho (protótipo: "Abrir ordem", com ícone de mais). */
export const MENSAGEM_MANUTENCAO_BOTAO_ABRIR_ORDEM = 'Abrir ordem';

// Alertas de revisão ---------------------------------------------------------

export const MENSAGEM_MANUTENCAO_ALERTAS_TITULO = 'Veículos próximos da revisão';
export const MENSAGEM_MANUTENCAO_ALERTA_UM = '1 requer atenção';
export const MENSAGEM_MANUTENCAO_ALERTA_VARIOS = '{0} requerem atenção';
export const MENSAGEM_MANUTENCAO_INTERVALO_PADRAO = 'Intervalo padrão: {0} km';
export const MENSAGEM_MANUTENCAO_PROXIMA_ROTULO = 'Próxima:';
export const MENSAGEM_MANUTENCAO_FALTAM = 'Faltam {0} km';
export const MENSAGEM_MANUTENCAO_FALTAM_APENAS = 'Faltam apenas {0} km';
export const MENSAGEM_MANUTENCAO_PASSOU_LIMITE = 'Passou {0} km do limite';
export const MENSAGEM_MANUTENCAO_CICLO_ATINGIDO = '{0}% do ciclo';
export const MENSAGEM_MANUTENCAO_CICLO_LIMITE = '{0}% do ciclo';
export const MENSAGEM_MANUTENCAO_BLOQUEAR_OFICINA = 'Bloquear para oficina';
export const MENSAGEM_MANUTENCAO_VER_HISTORICO = 'Ver histórico';
export const MENSAGEM_MANUTENCAO_NENHUM_ALERTA = 'Nenhum veículo próximo da revisão.';
/** Link que expande a tabela de alertas para todos os veículos recebidos ({0} = total da API). */
export const MENSAGEM_MANUTENCAO_VER_TODOS_ALERTAS = 'Ver os {0} veículos';
/** Mesmo link, depois de aberto: recolhe a tabela. */
export const MENSAGEM_MANUTENCAO_VER_MENOS_ALERTAS = 'Ver menos';
/** Nota com a expansão aberta quando a API mandou menos itens que o total (lista cortada no teto). */
export const MENSAGEM_MANUTENCAO_ALERTAS_PARCIAIS = 'Mostrando os {0} primeiros de {1} veículos.';

export function mensagemManutencaoVerTodosAlertas(total: string): string {
  return preencher(MENSAGEM_MANUTENCAO_VER_TODOS_ALERTAS, total);
}

export function mensagemManutencaoAlertasParciais(recebidos: string, total: string): string {
  return preencher(MENSAGEM_MANUTENCAO_ALERTAS_PARCIAIS, recebidos, total);
}
export const MENSAGEM_MANUTENCAO_ERRO_ALERTAS = 'Não foi possível carregar os alertas de revisão.';
export const MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO = 'Tentar de novo';
/** Cabeçalho da coluna do veículo na tabela de alertas (protótipo: "Veículo"). */
export const MENSAGEM_MANUTENCAO_COLUNA_VEICULO_ALERTA = 'Veículo';
/** Cabeçalho da coluna de quilometragem do alerta (protótipo). */
export const MENSAGEM_MANUTENCAO_COLUNA_QUILOMETRAGEM = 'Quilometragem';
/** Cabeçalho da coluna da barra do ciclo (protótipo). */
export const MENSAGEM_MANUTENCAO_COLUNA_CICLO = 'Ciclo de revisão';
/** Cabeçalho da coluna de ação dos alertas (protótipo). */
export const MENSAGEM_MANUTENCAO_COLUNA_ACAO = 'Ação';

// Metricas e resumo ----------------------------------------------------------

export const MENSAGEM_MANUTENCAO_METRICA_UMA_ORDEM = '1 ordem';
export const MENSAGEM_MANUTENCAO_METRICA_VARIAS_ORDENS = '{0} ordens';
export const MENSAGEM_MANUTENCAO_ERRO_RESUMO = 'Não foi possível carregar o resumo da manutenção.';
/** Frase do resumo da tabela (protótipo): "5 ordens ativas, R$ 15.097,50 de custo no mês". */
export const MENSAGEM_MANUTENCAO_CUSTO_NO_MES = 'de custo no mês';

// Histórico, filtros e tabela ------------------------------------------------

export const MENSAGEM_MANUTENCAO_HISTORICO_TITULO = 'Histórico e ordens de manutenção';
export const MENSAGEM_MANUTENCAO_HISTORICO_DESCRICAO = 'Ordens de manutenção abertas e encerradas da frota.';
export const MENSAGEM_MANUTENCAO_BUSCA = 'Buscar por placa, modelo ou código OS';
/** Rótulo acessível do grupo de tipo (o protótipo não mostra rótulo visível). */
export const MENSAGEM_MANUTENCAO_FILTRO_TIPO = 'Tipo de ordem';
export const MENSAGEM_MANUTENCAO_TIPO_TODAS = 'Todas';
/** Rótulo acessível do filtro de status (o protótipo não mostra rótulo visível). */
export const MENSAGEM_MANUTENCAO_FILTRO_STATUS = 'Status da ordem';
export const MENSAGEM_MANUTENCAO_STATUS_TODOS = 'Todos os status';
export const MENSAGEM_MANUTENCAO_STATUS_EXECUCAO = 'Em execução';
export const MENSAGEM_MANUTENCAO_STATUS_CONCLUIDA = 'Concluída';
export const MENSAGEM_MANUTENCAO_ATUALIZAR = 'Atualizar';
export const MENSAGEM_MANUTENCAO_LIMPAR_FILTROS = 'Limpar filtros';
export const MENSAGEM_MANUTENCAO_COLUNA_VEICULO = 'Veículo e placa';
export const MENSAGEM_MANUTENCAO_COLUNA_TIPO = 'Tipo';
export const MENSAGEM_MANUTENCAO_COLUNA_ENTRADA = 'Entrada';
export const MENSAGEM_MANUTENCAO_COLUNA_SAIDA = 'Saída';
export const MENSAGEM_MANUTENCAO_COLUNA_OFICINA = 'Oficina';
export const MENSAGEM_MANUTENCAO_COLUNA_CUSTO = 'Custo total';
export const MENSAGEM_MANUTENCAO_COLUNA_STATUS = 'Status';
export const MENSAGEM_MANUTENCAO_COLUNA_ACOES = 'Ações';
export const MENSAGEM_MANUTENCAO_EM_ABERTO = 'Em aberto';
export const MENSAGEM_MANUTENCAO_ENCERRAR_OS = 'Encerrar ordem';
export const MENSAGEM_MANUTENCAO_LISTA_VAZIA = 'Nenhuma ordem de manutenção encontrada.';
export const MENSAGEM_MANUTENCAO_ERRO_LISTA = 'Não foi possível carregar as ordens de manutenção.';
export const MENSAGEM_MANUTENCAO_LINHAS_POR_PAGINA = 'Linhas por página:';
/**
 * Nome dos itens no resumo do rodapé ("Exibindo 1 de 1 ordem de serviço"). G1c: o singular vale só para exatamente uma
 * ordem. Usado pela tela 14 e pela tela 10.
 */
export function mensagemManutencaoRodapeItens(quantidade: number): string {
  return quantidade === 1 ? 'ordem de serviço' : 'ordens de serviço';
}

// Modal de abrir ordem -------------------------------------------------------

export const MENSAGEM_MANUTENCAO_MODAL_ABRIR_TITULO = 'Abrir ordem de manutenção';
export const MENSAGEM_MANUTENCAO_CAMPO_VEICULO = 'Veículo';
/** Mesmo rótulo do cabeçalho da coluna "Tipo" (texto aprovado). */
export const MENSAGEM_MANUTENCAO_CAMPO_TIPO = 'Tipo';
export const MENSAGEM_MANUTENCAO_CAMPO_OFICINA = 'Oficina';
export const MENSAGEM_MANUTENCAO_CAMPO_DESCRICAO = 'Descrição';
export const MENSAGEM_MANUTENCAO_CAMPO_DATA_ENTRADA = 'Data de entrada';
export const MENSAGEM_MANUTENCAO_BOTAO_ABRIR_CONFIRMAR = 'Abrir ordem';
export const MENSAGEM_MANUTENCAO_BOTAO_CANCELAR = 'Cancelar';
export const MENSAGEM_MANUTENCAO_SUCESSO_ABRIR = 'Ordem de manutenção aberta. O veículo saiu da busca.';

// Modal de encerrar ordem ----------------------------------------------------

export const MENSAGEM_MANUTENCAO_CAMPO_KM_SAIDA = 'Quilometragem na saída';
export const MENSAGEM_MANUTENCAO_CAMPO_DATA_SAIDA = 'Data de saída';
export const MENSAGEM_MANUTENCAO_CAMPO_CUSTO = 'Custo (R$)';
export const MENSAGEM_MANUTENCAO_BOTAO_ENCERRAR_ORDEM = 'Encerrar ordem';
export const MENSAGEM_MANUTENCAO_SUCESSO_ENCERRAR = 'Ordem encerrada.';

// Validações do formulário (mesmos textos do servidor) -----------------------

export const MENSAGEM_MANUTENCAO_ERRO_VEICULO = 'Informe o veículo.';
export const MENSAGEM_MANUTENCAO_ERRO_TIPO = 'Informe o tipo da manutenção.';
export const MENSAGEM_MANUTENCAO_ERRO_DATA_ENTRADA_FUTURA = 'A data de entrada não pode ser futura.';
export const MENSAGEM_MANUTENCAO_ERRO_DATA_SAIDA_FUTURA = 'A data de saída não pode ser futura.';
export const MENSAGEM_MANUTENCAO_ERRO_DATA_SAIDA_ANTERIOR =
  'A data de saída não pode ser anterior à data de entrada.';
export const MENSAGEM_MANUTENCAO_ERRO_KM = 'Informe a quilometragem do veículo na saída.';
/** Aprovado pelo Kaio em 20/11/2026: a quilometragem tem de caber num inteiro de 32 bits (o servidor guarda int). Texto igual ao da vistoria, uso novo aqui. */
export const MENSAGEM_MANUTENCAO_ERRO_KM_LIMITE = 'Informe a quilometragem inteira entre 0 e 2.147.483.647 km.';
/** Aprovado pelo Kaio em 20/11/2026: o texto de custo do servidor (ErroManutencaoCustoPrecisao). */
export const MENSAGEM_MANUTENCAO_ERRO_CUSTO_PRECISAO =
  'O custo deve ter no máximo 8 dígitos inteiros e 2 casas decimais.';

/** Texto do alerta de revisão, quando há um só ou mais de um. `quantidade` decide o singular. */
export function mensagemManutencaoSeloAlertas(quantidade: number, quantidadeTexto: string): string {
  return quantidade === 1 ? MENSAGEM_MANUTENCAO_ALERTA_UM : preencher(MENSAGEM_MANUTENCAO_ALERTA_VARIOS, quantidadeTexto);
}

/** "1 com revisão vencida" ou "2 com revisão vencida" (protótipo: resumo em frase acima da tabela). */
export function mensagemManutencaoAlertasVencidos(quantidade: number, quantidadeTexto: string): string {
  return quantidade === 1 ? '1 com revisão vencida' : `${quantidadeTexto} com revisão vencida`;
}

export function mensagemManutencaoIntervalo(kmTexto: string): string {
  return preencher(MENSAGEM_MANUTENCAO_INTERVALO_PADRAO, kmTexto);
}


export function mensagemManutencaoFaltam(kmTexto: string): string {
  return preencher(MENSAGEM_MANUTENCAO_FALTAM, kmTexto);
}

export function mensagemManutencaoFaltamApenas(kmTexto: string): string {
  return preencher(MENSAGEM_MANUTENCAO_FALTAM_APENAS, kmTexto);
}

export function mensagemManutencaoPassouLimite(kmTexto: string): string {
  return preencher(MENSAGEM_MANUTENCAO_PASSOU_LIMITE, kmTexto);
}

export function mensagemManutencaoCicloAtingido(percentualTexto: string): string {
  return preencher(MENSAGEM_MANUTENCAO_CICLO_ATINGIDO, percentualTexto);
}

export function mensagemManutencaoCicloLimite(percentualTexto: string): string {
  return preencher(MENSAGEM_MANUTENCAO_CICLO_LIMITE, percentualTexto);
}

/** "1 ordem" ou "18 ordens": o singular só para exatamente uma. */
export function mensagemManutencaoOrdensAtivas(quantidade: number, quantidadeTexto: string): string {
  return quantidade === 1
    ? MENSAGEM_MANUTENCAO_METRICA_UMA_ORDEM
    : preencher(MENSAGEM_MANUTENCAO_METRICA_VARIAS_ORDENS, quantidadeTexto);
}

/** "ativa" para uma ordem, "ativas" para mais de uma (depois do número na frase do resumo). */
export function mensagemManutencaoAtivas(quantidade: number): string {
  return quantidade === 1 ? 'ativa' : 'ativas';
}

/** Código da OS na tabela e no cartão (o número é o id da ordem). */
export function mensagemManutencaoOs(idManutencao: number): string {
  return `OS #${idManutencao}`;
}

export function mensagemManutencaoEncerrarTitulo(idManutencao: number): string {
  return preencher('Encerrar ordem #{0}', String(idManutencao));
}

export function mensagemManutencaoOficinaTamanho(maximo: number): string {
  return preencher('A oficina deve ter no máximo {0} caracteres.', String(maximo));
}

export function mensagemManutencaoDescricaoTamanho(maximo: number): string {
  return preencher('A descrição deve ter no máximo {0} caracteres.', String(maximo));
}
