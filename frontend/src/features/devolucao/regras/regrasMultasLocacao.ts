/** Consulta de multas: o clique lança cobranças na locação, então só abre a confirmação com a consulta disponível. */
export interface EstadoConsultaMultas {
  /** Locação aberta, com vistoria de saída (a consulta usa placa e período registrados). */
  habilitada: boolean;
  /** Consulta em curso ou contexto em atualização. */
  ocupada: boolean;
}

/** Abre a caixa de confirmação só com a consulta disponível e sem nada em curso. */
export function podeAbrirConfirmacaoMultas(estado: EstadoConsultaMultas): boolean {
  return estado.habilitada && !estado.ocupada;
}

/** Confirma a consulta só com a consulta disponível e sem nada em curso (o botão da caixa segue esta regra). */
export function podeConfirmarConsultaMultas(estado: EstadoConsultaMultas): boolean {
  return estado.habilitada && !estado.ocupada;
}

/** Cancela a caixa só antes de confirmar: com a consulta em curso ela já pode ter lançado as cobranças, então não há o que cancelar. */
export function podeCancelarConfirmacaoMultas(estado: { consultando: boolean }): boolean {
  return !estado.consultando;
}

/**
 * Trava síncrona da confirmação. Fica fora do render: duas confirmações no mesmo tique (antes do próximo render) veem a mesma trava.
 */
export interface TravaConfirmacaoMultas {
  emCurso: boolean;
}

export interface AcoesConfirmacaoMultas {
  /** Consulta de multas; o bloco já trata o erro, então a promessa não deve rejeitar (se rejeitar, a trava é liberada mesmo assim). */
  consultar: () => Promise<void>;
  /** Chamado uma vez, quando a consulta começa. */
  aoIniciar: () => void;
  /** Chamado uma vez, quando a consulta termina (sucesso, erro ou resolução imediata). */
  aoTerminar: () => void;
}

/**
 * Confirma a consulta de multas. Com a consulta em curso, a chamada seguinte não faz nada: não consulta, não chama
 * `aoIniciar` nem `aoTerminar`. Só a chamada que começou a consulta recebe o fim dela. Retorna true quando esta chamada
 * iniciou a consulta.
 */
export async function confirmarConsultaMultas(trava: TravaConfirmacaoMultas, acoes: AcoesConfirmacaoMultas): Promise<boolean> {
  // Até o primeiro await, a função roda inteira de forma síncrona: a checagem e a trava acontecem antes de qualquer outra chamada.
  if (trava.emCurso) return false;
  trava.emCurso = true;
  acoes.aoIniciar();
  try {
    await acoes.consultar();
  } catch {
    // O erro é mostrado pelo próprio bloco; aqui só a trava precisa ser liberada.
  } finally {
    trava.emCurso = false;
    acoes.aoTerminar();
  }
  return true;
}

/** Estado da caixa de multas: fechada, aberta à espera de confirmação, ou aberta com a consulta em curso. */
export type EstadoCaixaMultas = 'fechada' | 'aberta' | 'consultando';

/** Eventos que mudam a caixa: abrir (botão de consultar), cancelar, confirmar e fim da consulta (sucesso ou erro). */
export type EventoCaixaMultas = 'abrir' | 'cancelar' | 'confirmar' | 'consultaTerminou';

/**
 * Próximo estado da caixa de multas. Sequência: fechada -> aberta (abrir) -> consultando (confirmar) -> fechada (consultaTerminou).
 * Cancelar só fecha antes de confirmar. Evento que não vale no estado atual não muda nada.
 */
export function proximoEstadoCaixaMultas(
  estado: EstadoCaixaMultas,
  evento: EventoCaixaMultas,
  contexto: EstadoConsultaMultas,
): EstadoCaixaMultas {
  if (evento === 'abrir') return estado === 'fechada' && podeAbrirConfirmacaoMultas(contexto) ? 'aberta' : estado;
  if (evento === 'confirmar') return estado === 'aberta' && podeConfirmarConsultaMultas(contexto) ? 'consultando' : estado;
  if (evento === 'cancelar') return estado !== 'fechada' && podeCancelarConfirmacaoMultas({ consultando: estado === 'consultando' }) ? 'fechada' : estado;
  return estado === 'consultando' ? 'fechada' : estado;
}

/** A caixa aparece só quando foi aberta e a consulta continua disponível; se a locação deixar de ser aberta, ela some. */
export function caixaConfirmacaoMultasVisivel(estado: { aberta: boolean; habilitada: boolean }): boolean {
  return estado.aberta && estado.habilitada;
}
