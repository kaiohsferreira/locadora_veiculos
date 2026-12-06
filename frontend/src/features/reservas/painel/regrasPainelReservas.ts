/**
 * Regras do painel de reservas e locações (tela 15). Função pura, sem React. O servidor manda a lista de hoje; a tela só
 * conta, ordena, filtra e escolhe os botões de cada item (regras do front sobre o retorno de GET /api/painel-operacional/hoje).
 */
import { proporcaoAnelFrota } from '@/features/frota/cartoes/cartoesResumoFrota';
import { podeEncerrarLocacao } from '@/features/devolucao/regras/regrasDevolucao';
import { podeEmitirContratoLocacao } from '@/features/locacoes/contrato/permissoesContrato';
import { acaoDaLinha, textoColunaReserva } from '@/features/locacoes/retirada/regrasEntradaRetirada';
import { formatarPercentual } from '@/lib/formatadoresPainel';
import { MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE, MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA } from '@/lib/mensagens';
import type { CargoFuncionario } from '@/types/enums';
import type { ItemPainelOperacional, RespostaPainelOperacionalHoje } from '@/types/painelOperacional';

/** Pendente: a reserva ainda não virou locação (origem RESERVA). */
export function ehPendente(item: ItemPainelOperacional): boolean {
  return item.origem === 'RESERVA';
}

/** Entregue: a locação já foi aberta hoje (origem LOCACAO). */
export function ehEntregue(item: ItemPainelOperacional): boolean {
  return item.origem === 'LOCACAO';
}

/** Chave de React de uma linha. A mesma nas duas listas: id da locação antes do da reserva. */
export function chaveDoItem(item: ItemPainelOperacional): string {
  return `${item.origem}-${item.idLocacao ?? item.idReserva ?? item.placa}`;
}

/**
 * Código da linha como aparece nesta tela: "#AV-00042" quando a reserva tem código do servidor. Sem código (reserva ou
 * locação sem reserva), usa o texto de antes (número da locação) ou vazio, e a tela não mostra a linha.
 */
export function rotuloCodigoDoItem(item: ItemPainelOperacional): string {
  if (item.codigoReserva !== null) return `#${item.codigoReserva}`;
  return textoColunaReserva(item);
}

/** Devolução com atraso: status ATRASADA do servidor. */
export function ehComAtraso(item: ItemPainelOperacional): boolean {
  return item.status === 'ATRASADA';
}

/** Fila de retiradas: pendentes primeiro, cada grupo na ordem que o servidor mandou (data e id). */
export function retiradasOrdenadas(retiradas: readonly ItemPainelOperacional[]): ItemPainelOperacional[] {
  return [...retiradas.filter(ehPendente), ...retiradas.filter(ehEntregue)];
}

/**
 * Devoluções do dia que a tela mostra: só as de locação. Uma reserva sem locação não é devolvida, então fica de fora.
 */
export function devolucoesDeLocacao(devolucoes: readonly ItemPainelOperacional[]): ItemPainelOperacional[] {
  return devolucoes.filter(ehEntregue);
}

/** Parte sobre total em porcentagem, arredondada e limitada a 0 e 100. Total zero resulta em zero (sem divisão por zero). */
function porcentagemLimitada(parte: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((parte * 100) / total));
}

/**
 * Barra de devoluções: concluídas hoje ÷ (concluídas hoje + previstas ainda em aberto). `devolucoesConcluidasHoje` é o que
 * aconteceu hoje e não é subconjunto da lista, por isso entra inteiro no denominador.
 */
export function progressoDevolucoes(concluidas: number, previstasEmAberto: number): number {
  return porcentagemLimitada(concluidas, concluidas + previstasEmAberto);
}

/** Barra de vistorias: pendentes ÷ entregues hoje (retiradas de locação). Zero quando não há entregue. */
export function progressoVistorias(pendentes: number, entreguesHoje: number): number {
  return porcentagemLimitada(pendentes, entreguesHoje);
}

export interface ResumoPainelReservas {
  retiradasTotal: number;
  entregues: number;
  pendentes: number;
  /** Entregues em percentual do total, de 0 a 100, para a barra do cartão de retiradas. */
  progressoRetiradas: number;
  devolucoesTotal: number;
  devolucoesComAtraso: number;
  /** v4: locações finalizadas hoje, "N concluídas". */
  devolucoesConcluidas: number;
  /** v4: barra de devoluções (ver progressoDevolucoes). */
  progressoDevolucoes: number;
  /** v4: locações em aberto com retirada hoje e sem vistoria de entrada. */
  vistoriasPendentes: number;
  /** v4: barra de vistorias (ver progressoVistorias). */
  progressoVistorias: number;
  /** v4: taxa da frota já formatada com 1 casa e vírgula ("88,4%"), o mesmo formato das telas 11 e 12. */
  taxaOcupacaoTexto: string;
  /** v4: arco do anel da ocupação, de 0 a 100 (decorativo; o texto acessível diz a taxa e a base). */
  anelOcupacao: number;
  veiculosLocados: number;
  totalVeiculos: number;
}

/**
 * Contagens da faixa e dos cartões, derivadas da lista e dos campos novos da resposta (v4). Os campos novos são aditivos:
 * sem eles o cartão mostra zero, sem quebrar a tela.
 */
export function resumirPainelReservas(resposta: RespostaPainelOperacionalHoje): ResumoPainelReservas {
  // Na visão da equipe (painel-operacional v5) o servidor manda os totais antes do corte em 200; sem eles, conta a lista.
  const retiradasTotal = resposta.retiradasTotal ?? resposta.retiradas.length;
  const entregues = resposta.retiradas.filter(ehEntregue).length;
  const devolucoes = devolucoesDeLocacao(resposta.devolucoes);
  const devolucoesConcluidas = resposta.devolucoesConcluidasHoje;
  const vistoriasPendentes = resposta.vistoriasPendentes;
  return {
    retiradasTotal,
    entregues,
    pendentes: resposta.retiradas.filter(ehPendente).length,
    progressoRetiradas: retiradasTotal === 0 ? 0 : Math.round((entregues * 100) / retiradasTotal),
    devolucoesTotal: resposta.devolucoesTotal ?? devolucoes.length,
    devolucoesComAtraso: devolucoes.filter(ehComAtraso).length,
    devolucoesConcluidas,
    progressoDevolucoes: progressoDevolucoes(devolucoesConcluidas, devolucoes.length),
    vistoriasPendentes,
    progressoVistorias: progressoVistorias(vistoriasPendentes, entregues),
    taxaOcupacaoTexto: formatarPercentual(resposta.taxaOcupacaoPercentual, 1),
    anelOcupacao: proporcaoAnelFrota(resposta.taxaOcupacaoPercentual),
    veiculosLocados: resposta.veiculosLocados,
    totalVeiculos: resposta.totalVeiculos,
  };
}

/** Aviso da vistoria de entrada de uma locação: alerta (pendente) ou confirmação (registrada). */
export interface AvisoVistoriaRetirada {
  alerta: boolean;
  icone: 'warning' | 'verified';
  texto: string;
}

/**
 * Aviso de vistoria de entrada, só em item de locação. `vistoriaPendente` verdadeiro é alerta; falso é confirmação; nulo
 * (reserva, ou campo ausente) não mostra aviso.
 */
export function avisoDaVistoria(item: ItemPainelOperacional): AvisoVistoriaRetirada | null {
  if (!ehEntregue(item) || typeof item.vistoriaPendente !== 'boolean') return null;
  if (item.vistoriaPendente) {
    return { alerta: true, icone: 'warning', texto: MENSAGEM_RESERVAS_PAINEL_VISTORIA_PENDENTE };
  }
  return { alerta: false, icone: 'verified', texto: MENSAGEM_RESERVAS_PAINEL_VISTORIA_REGISTRADA };
}

/** Partes da linha do código no cartão da fila: o código (se houver), o CPF mascarado (se houver) e o separador entre os dois. */
export interface DadosLinhaCartao {
  codigo: string;
  cpf: string | null;
  separador: boolean;
}

/** Linha do código: "#AV-00042 • CPF: 184.***.***-09". Sem código, só o CPF; sem CPF, nada de separador. */
export function dadosLinhaDoCartao(item: ItemPainelOperacional): DadosLinhaCartao {
  const codigo = rotuloCodigoDoItem(item);
  const cpf = item.cpfMascarado;
  return { codigo, cpf, separador: codigo !== '' && cpf !== null };
}

/** Destinos dos botões de uma retirada. `entregar` leva à retirada da reserva (tela 16); `vistoria` e `contrato` à locação. */
export interface AcaoRetirada {
  tipo: 'entregar' | 'vistoria' | 'contrato';
  id: number;
}

/**
 * Botões de um item da fila. Reserva (pendente): "Entregar Veículo". Locação (entregue): "Termo Vistoria" e, só para quem
 * emite o contrato, "Emitir Contrato" (a rota da tela 08 é só ATENDENTE e ADMINISTRADOR). Item sem o id da própria origem
 * não tem botão.
 */
export function acoesDaRetirada(item: ItemPainelOperacional, cargo: CargoFuncionario | null): AcaoRetirada[] {
  const acao = acaoDaLinha(item);
  if (acao === null) return [];
  if (acao.tipo === 'retirada') return [{ tipo: 'entregar', id: acao.id }];
  const acoes: AcaoRetirada[] = [{ tipo: 'vistoria', id: acao.id }];
  if (podeEmitirContratoLocacao(cargo)) acoes.push({ tipo: 'contrato', id: acao.id });
  return acoes;
}

/**
 * Id da locação para o botão "Registrar devolução" (leva à tela 06). Só para quem pode encerrar locação (mesma lista da
 * tela de devoluções). Nulo quando não há botão.
 */
export function idLocacaoParaRegistrarDevolucao(item: ItemPainelOperacional, cargo: CargoFuncionario | null): number | null {
  if (!ehEntregue(item) || item.idLocacao === null) return null;
  return podeEncerrarLocacao(cargo) ? item.idLocacao : null;
}

/**
 * Id da locação para o "Ver detalhe" da devolução na visão da equipe da plataforma (leva à tela 06, em leitura). Só item de
 * locação com id; não depende do cargo, porque a equipe não encerra a locação, só a consulta. Nulo quando não há link.
 */
export function idLocacaoParaVerDetalheDevolucao(item: ItemPainelOperacional): number | null {
  if (!ehEntregue(item) || item.idLocacao === null) return null;
  return item.idLocacao;
}
