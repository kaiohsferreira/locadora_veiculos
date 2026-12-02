/** Textos do painel de reservas e locações (tela 15, P3-FE-06). Os do desenho vêm sem mudança, salvo quando indicado. */

export const MENSAGEM_RESERVAS_PAINEL_TITULO_DOCUMENTO = 'Painel de reservas e locações';
export const MENSAGEM_RESERVAS_PAINEL_SELO = 'Terminal Operacional';
/** Texto novo: o do desenho fala de vistorias digitais, que o sistema não tem. */
export const MENSAGEM_RESERVAS_PAINEL_SUBTITULO = 'Retiradas e devoluções previstas para hoje.';
export const MENSAGEM_RESERVAS_PAINEL_TITULO = 'Reservas e Locações';
/** Texto novo: o desenho diz "Bipar Chave / QR Code", mas o sistema não lê QR Code. Leva à busca pelo código da reserva. */
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR = 'Buscar reserva por código';
/** Texto novo: refaz a leitura do painel. Se a leitura falhar, os dados que já estavam na tela continuam. */
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR = 'Atualizar painel';
/** Texto novo: anunciado a leitores de tela enquanto a consulta do painel carrega. */
export const MENSAGEM_RESERVAS_PAINEL_CARREGANDO = 'Carregando as retiradas e devoluções do dia.';

export const MENSAGEM_RESERVAS_PAINEL_CARTAO_RETIRADAS = 'Retiradas de Hoje';
export const MENSAGEM_RESERVAS_PAINEL_CARTAO_DEVOLUCOES = 'Devoluções de Hoje';
export const MENSAGEM_RESERVAS_PAINEL_FILA_TITULO = 'Fila de Atendimento e Despacho de Hoje';
/** Texto trocado: a fila é pendentes primeiro, depois entregues (reserva não tem hora, então não é cronológica). */
export const MENSAGEM_RESERVAS_PAINEL_FILA_ORDEM = 'Pendentes primeiro';
export const MENSAGEM_RESERVAS_PAINEL_CARTAO_VEICULO = 'Veículo';
export const MENSAGEM_RESERVAS_PAINEL_CARTAO_IDENTIFICACAO = 'Identificação';
/** Texto novo: o desenho diz "Status de Liberação", que não existe no sistema. */
export const MENSAGEM_RESERVAS_PAINEL_CARTAO_SITUACAO = 'Situação';

export const MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR = 'Entregar Veículo';
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA = 'Termo Vistoria';
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO = 'Emitir Contrato';
/** Mesmo texto da lista de devoluções pendentes da tela 16 (mensagensDevolucao). */
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO = 'Registrar devolução';
/** Texto novo: a coluna da direita no lugar do checklist do desenho (desvio aprovado pelo Kaio). */
export const MENSAGEM_RESERVAS_PAINEL_DEVOLUCOES_TITULO = 'Devoluções Previstas';

export const MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS = 'Nenhuma retirada prevista para hoje.';
export const MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES = 'Nenhuma devolução prevista para hoje.';

/** Quantidade com a palavra no singular ou no plural: "1 retirada", "2 retiradas". */
export function mensagemReservasPainelContagem(quantidade: number, singular: string, plural: string): string {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

/** Aba da tela, com o dia e o mês (dd/MM) de hoje: "Quadro Operacional de Hoje (14/11)". */
export function mensagemReservasPainelAbaHoje(diaEMes: string): string {
  return `Quadro Operacional de Hoje (${diaEMes})`;
}

/** Faixa do topo: "Atualizado às 09:15" (no lugar de "Sincronizado Agora"). */
export function mensagemReservasPainelAtualizado(hora: string): string {
  return `Atualizado às ${hora}`;
}

/** Palavra do cartão de retiradas, ao lado do número: "agendada" ou "agendadas" (o número sai à parte). */
export function mensagemReservasPainelPalavraAgendadas(quantidade: number): string {
  return quantidade === 1 ? 'agendada' : 'agendadas';
}

/** Palavra do cartão de devoluções, ao lado do número: "prevista" ou "previstas" (o número sai à parte). */
export function mensagemReservasPainelPalavraPrevistas(quantidade: number): string {
  return quantidade === 1 ? 'prevista' : 'previstas';
}

/** Um pedaço da frase da faixa. `destaque` marca o que o desenho põe em negrito; `tom` pinta o pedaço (vistorias, laranja). */
export interface ParteFraseDoDia {
  texto: string;
  destaque: boolean;
  tom?: 'laranja';
}

/** Rótulo do número de vistorias, com a palavra no singular ou no plural: "1 vistoria", "2 vistorias". */
export function mensagemReservasPainelVistorias(quantidade: number): string {
  return mensagemReservasPainelContagem(quantidade, 'vistoria', 'vistorias');
}

/** Palavra "pendente" ou "pendentes" depois do número de vistorias (texto da frase da faixa). */
export function mensagemReservasPainelPalavraPendentesVistoria(quantidade: number): string {
  return quantidade === 1 ? 'pendente' : 'pendentes';
}

/**
 * Frase da faixa, em pedaços para o negrito e a cor. Cada palavra concorda com a sua quantidade: "2 retiradas programadas
 * para hoje (30/11/2026), 1 devolução prevista e 1 vistoria pendente." Vistorias aparecem sempre, inclusive com zero.
 */
export function partesResumoDoDia(retiradas: number, dataStr: string, devolucoes: number, vistorias: number): ParteFraseDoDia[] {
  const palavraRetirada = retiradas === 1 ? 'retirada' : 'retiradas';
  const programada = retiradas === 1 ? 'programada' : 'programadas';
  const palavraDevolucao = devolucoes === 1 ? 'devolução' : 'devoluções';
  return [
    { texto: `${retiradas} ${palavraRetirada}`, destaque: true },
    { texto: ` ${programada} para hoje (${dataStr}), `, destaque: false },
    { texto: `${devolucoes} ${palavraDevolucao}`, destaque: true },
    { texto: ` ${mensagemReservasPainelPalavraPrevistas(devolucoes)} e `, destaque: false },
    { texto: mensagemReservasPainelVistorias(vistorias), destaque: true, tom: 'laranja' },
    { texto: ` ${mensagemReservasPainelPalavraPendentesVistoria(vistorias)}.`, destaque: false },
  ];
}

/** Faixa do topo, como texto corrido (a tela usa as partes para o negrito e a cor). */
export function mensagemReservasPainelResumoDoDia(retiradas: number, dataStr: string, devolucoes: number, vistorias: number): string {
  return partesResumoDoDia(retiradas, dataStr, devolucoes, vistorias)
    .map((parte) => parte.texto)
    .join('');
}

/** Cartão de ocupação: rótulo (no lugar de "Ocupação do Pátio", que não existe no sistema). */
export const MENSAGEM_RESERVAS_PAINEL_CARTAO_OCUPACAO = 'Ocupação da Frota';

/** Cartão de devoluções, rodapé à esquerda: "18 concluídas" (o que aconteceu hoje). */
export function mensagemReservasPainelConcluidas(quantidade: number): string {
  return mensagemReservasPainelContagem(quantidade, 'concluída', 'concluídas');
}

/** Cartão de vistorias pendentes: número com a palavra de ação, "requer ação" ou "requerem ação". */
export const MENSAGEM_RESERVAS_PAINEL_CARTAO_VISTORIAS = 'Vistorias Pendentes';
export function mensagemReservasPainelRequerAcao(quantidade: number): string {
  return quantidade === 1 ? 'requer ação' : 'requerem ação';
}

/** Rodapé do cartão de vistorias e base da barra: "3 entregues hoje" (retiradas de locação de hoje). */
export function mensagemReservasPainelEntreguesHoje(quantidade: number): string {
  return mensagemReservasPainelContagem(quantidade, 'entregue hoje', 'entregues hoje');
}

/** Separador entre o código e o CPF na linha do cartão (o desenho usa o ponto médio). */
export const MENSAGEM_RESERVAS_PAINEL_SEPARADOR_CODIGO_CPF = '•';
/** CPF mascarado na linha do código: "CPF: 184.***.***-09". Só aparece quando o servidor manda o CPF. */
export function mensagemReservasPainelCpf(cpfMascarado: string): string {
  return `CPF: ${cpfMascarado}`;
}

/** Aviso de vistoria de entrada pendente (locação sem vistoria de entrada). Nome de vistoria igual ao das telas 19 e devolução. */
export const MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE = 'Vistoria de entrada pendente.';
/** Aviso de vistoria de entrada registrada (locação com vistoria de entrada). */
export const MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA = 'Vistoria de entrada registrada.';

/** Rodapé do cartão de retiradas: "29 entregues". */
export function mensagemReservasPainelEntregues(quantidade: number): string {
  return mensagemReservasPainelContagem(quantidade, 'entregue', 'entregues');
}

/** Rodapé do cartão de retiradas e pílula da fila: "19 pendentes". */
export function mensagemReservasPainelPendentes(quantidade: number): string {
  return mensagemReservasPainelContagem(quantidade, 'pendente', 'pendentes');
}

/** Rodapé do cartão de devoluções: "2 c/ atraso" (texto do desenho). */
export function mensagemReservasPainelComAtraso(quantidade: number): string {
  return `${quantidade} c/ atraso`;
}

/** Nome acessível de um botão de linha: "Entregar Veículo #AV-00042" (todas as linhas têm o mesmo texto visível). */
export function mensagemReservasPainelAcao(botao: string, referencia: string): string {
  return referencia === '' ? botao : `${botao} ${referencia}`;
}
