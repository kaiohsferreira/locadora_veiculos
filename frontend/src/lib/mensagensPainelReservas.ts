/**
 * Textos do painel de reservas e locações (tela de back office BoReservas, P3-FE-06). Os do protótipo do redesign (11/12/2026)
 * estão aprovados pelo Kaio; os que o protótipo não desenha (ocupação, concluídas, entregue às) seguem o mesmo tom.
 */

export const MENSAGEM_RESERVAS_PAINEL_TITULO_DOCUMENTO = 'Painel de reservas e locações';
export const MENSAGEM_RESERVAS_PAINEL_TITULO = 'Reservas e locações';
/** Texto novo: anunciado a leitores de tela enquanto a consulta do painel carrega. */
export const MENSAGEM_RESERVAS_PAINEL_CARREGANDO = 'Carregando as retiradas e devoluções do dia.';
/** Botão principal do cabeçalho: leva à busca de retirada pelo código da reserva. */
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_BUSCAR = 'Buscar reserva por código';
/** Refaz a leitura do painel. Se a leitura falhar, os dados que já estavam na tela continuam. */
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_ATUALIZAR = 'Atualizar painel';

/** Subtítulo do cabeçalho, com o dia e a hora da última leitura: "Quadro operacional de hoje (11/12). Atualizado às 08:42." */
export function mensagemReservasPainelQuadroDeHoje(diaEMes: string, hora: string): string {
  return `Quadro operacional de hoje (${diaEMes}). ${mensagemReservasPainelAtualizado(hora)}.`;
}

/** Hora da última leitura, sem o ponto final (usada no subtítulo). */
export function mensagemReservasPainelAtualizado(hora: string): string {
  return `Atualizado às ${hora}`;
}

export const MENSAGEM_RESERVAS_PAINEL_FILA_TITULO = 'Retiradas de hoje';
/** Subtítulo da fila: "3 agendadas, 1 entregue hoje. Pendentes primeiro." (pendentes primeiro, sem hora na reserva). */
export function mensagemReservasPainelSubtituloRetiradas(agendadas: number, entregues: number): string {
  return `${agendadas} ${mensagemReservasPainelPalavraAgendadas(agendadas)}, ${mensagemReservasPainelEntreguesHoje(entregues)}. Pendentes primeiro.`;
}

export const MENSAGEM_RESERVAS_PAINEL_DEVOLUCOES_TITULO = 'Devoluções previstas';
/**
 * Subtítulo da coluna de devoluções: "4 previstas, 1 com atraso." e, pelo que aconteceu hoje, "2 concluídas hoje." (o
 * protótipo não desenha as concluídas; o número continua na tela).
 */
export function mensagemReservasPainelSubtituloDevolucoes(previstas: number, comAtraso: number, concluidas: number): string {
  return `${previstas} ${mensagemReservasPainelPalavraPrevistas(previstas)}, ${comAtraso} com atraso. ${mensagemReservasPainelConcluidas(concluidas)} hoje.`;
}

export const MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR = 'Entregar veículo';
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA = 'Termo de vistoria';
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO = 'Emitir contrato';
/** Mesmo texto da lista de devoluções pendentes da tela de retirada (mensagensDevolucao). */
export const MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO = 'Registrar devolução';

export const MENSAGEM_RESERVAS_PAINEL_VAZIO_RETIRADAS = 'Nenhuma retirada prevista para hoje.';
export const MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES = 'Nenhuma devolução prevista para hoje.';

/** Quantidade com a palavra no singular ou no plural: "1 retirada", "2 retiradas". */
export function mensagemReservasPainelContagem(quantidade: number, singular: string, plural: string): string {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

/** Palavra do cartão de retiradas, ao lado do número: "agendada" ou "agendadas". */
export function mensagemReservasPainelPalavraAgendadas(quantidade: number): string {
  return quantidade === 1 ? 'agendada' : 'agendadas';
}

/** Palavra das devoluções previstas: "prevista" ou "previstas". */
export function mensagemReservasPainelPalavraPrevistas(quantidade: number): string {
  return quantidade === 1 ? 'prevista' : 'previstas';
}

/** Um pedaço da frase do resumo. `destaque` marca o que vai em negrito; `tom` pinta o pedaço. */
export interface ParteFraseDoDia {
  texto: string;
  destaque: boolean;
  tom?: 'vistoria' | 'atraso';
}

/** Rótulo do número de vistorias, com a palavra no singular ou no plural: "1 vistoria", "2 vistorias". */
export function mensagemReservasPainelVistorias(quantidade: number): string {
  return mensagemReservasPainelContagem(quantidade, 'vistoria', 'vistorias');
}

/** Palavra "pendente" ou "pendentes" depois do número de vistorias (texto da frase do resumo). */
export function mensagemReservasPainelPalavraPendentesVistoria(quantidade: number): string {
  return quantidade === 1 ? 'pendente' : 'pendentes';
}

/** Palavra de devolução com atraso, no singular ou no plural: "1 devolução com atraso", "2 devoluções com atraso". */
function palavraDevolucoes(quantidade: number): string {
  return quantidade === 1 ? 'devolução' : 'devoluções';
}

/**
 * Frase do resumo do dia, em pedaços para o negrito e a cor. Cada palavra concorda com a sua quantidade: "3 retiradas
 * programadas para hoje (11/12/2026), 4 devoluções previstas e 1 vistoria pendente." A última frase, com as devoluções
 * atrasadas, só aparece quando há alguma: "1 devolução com atraso."
 */
export function partesResumoDoDia(retiradas: number, dataStr: string, devolucoes: number, vistorias: number, comAtraso = 0): ParteFraseDoDia[] {
  const palavraRetirada = retiradas === 1 ? 'retirada' : 'retiradas';
  const programada = retiradas === 1 ? 'programada' : 'programadas';
  const partes: ParteFraseDoDia[] = [
    { texto: `${retiradas} ${palavraRetirada}`, destaque: true },
    { texto: ` ${programada} para hoje (${dataStr}), `, destaque: false },
    { texto: `${devolucoes} ${palavraDevolucoes(devolucoes)}`, destaque: true },
    { texto: ` ${mensagemReservasPainelPalavraPrevistas(devolucoes)} e `, destaque: false },
    { texto: mensagemReservasPainelVistorias(vistorias), destaque: true, tom: 'vistoria' },
    { texto: ` ${mensagemReservasPainelPalavraPendentesVistoria(vistorias)}.`, destaque: false },
  ];
  if (comAtraso > 0) {
    partes.push({ texto: ' ', destaque: false });
    partes.push({ texto: `${comAtraso} ${palavraDevolucoes(comAtraso)} com atraso.`, destaque: true, tom: 'atraso' });
  }
  return partes;
}

/** Frase do resumo como texto corrido (a tela usa as partes para o negrito e a cor). */
export function mensagemReservasPainelResumoDoDia(retiradas: number, dataStr: string, devolucoes: number, vistorias: number, comAtraso = 0): string {
  return partesResumoDoDia(retiradas, dataStr, devolucoes, vistorias, comAtraso)
    .map((parte) => parte.texto)
    .join('');
}

/** Linha da ocupação da frota, abaixo da frase: "Ocupação da frota: 88,4% (9 de 11 veículos locados)." (taxa já formatada). */
export function mensagemReservasPainelOcupacao(taxaTexto: string, locados: number, total: number): string {
  return `Ocupação da frota: ${taxaTexto} (${locados} de ${total} veículos locados).`;
}

/** Hora da entrega de quem já retirou hoje: "Entregue às 14:32". */
export function mensagemReservasPainelEntregueAs(hora: string): string {
  return `Entregue às ${hora}`;
}

/** Cartão de devoluções, a parte "concluídas": "18 concluídas". */
export function mensagemReservasPainelConcluidas(quantidade: number): string {
  return mensagemReservasPainelContagem(quantidade, 'concluída', 'concluídas');
}

/** Rodapé de quem já foi entregue hoje: "3 entregues hoje". */
export function mensagemReservasPainelEntreguesHoje(quantidade: number): string {
  return mensagemReservasPainelContagem(quantidade, 'entregue hoje', 'entregues hoje');
}

/** Separador entre o código e o CPF na linha da retirada (o protótipo usa vírgula). */
export const MENSAGEM_RESERVAS_PAINEL_SEPARADOR_CODIGO_CPF = ',';
/** CPF mascarado na linha do código: "CPF: 184.***.***-09". Só aparece quando o servidor manda o CPF. */
export function mensagemReservasPainelCpf(cpfMascarado: string): string {
  return `CPF: ${cpfMascarado}`;
}

/** Selo da vistoria de entrada pendente (locação sem vistoria de entrada). */
export const MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE = 'Vistoria de entrada pendente';
/** Selo da vistoria de entrada registrada (locação com vistoria de entrada). */
export const MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA = 'Vistoria de entrada registrada';

/** Rótulo da seção do resumo em frase (acessível; o texto visível é a frase). */
export const MENSAGEM_RESERVAS_PAINEL_RESUMO_DO_DIA = 'Resumo do dia';

/** Selo de uma reserva na fila: "Reserva " mais o status em minúsculas (ex.: "Reserva ativa"). */
export function mensagemReservaNaFila(statusEmMinusculas: string): string {
  return `Reserva ${statusEmMinusculas}`;
}
/** Selo de locação de hoje sem o campo da vistoria (a resposta não trouxe `vistoriaPendente`). */
export const MENSAGEM_RESERVAS_PAINEL_ENTREGUE_HOJE = 'Entregue hoje';

/** Nome acessível de um botão de linha: "Entregar veículo AV-00042" (todas as linhas têm o mesmo texto visível). */
export function mensagemReservasPainelAcao(botao: string, referencia: string): string {
  return referencia === '' ? botao : `${botao} ${referencia}`;
}
