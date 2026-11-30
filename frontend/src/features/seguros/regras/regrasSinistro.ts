/** Funções puras do detalhe do sinistro (P9-FE-02): próximos status, etapas do progresso, código, iniciais e leitura do id. */
import { formatarCodigoSinistro } from '@/lib/formatters';
import {
  SINISTRO_ETAPA_AGUARDANDO_ANALISE,
  SINISTRO_ETAPA_AGUARDANDO_APROVACAO,
  SINISTRO_ETAPA_AGUARDANDO_ENCERRAMENTO,
  SINISTRO_ETAPA_ANALISE,
  SINISTRO_ETAPA_APROVACAO,
  SINISTRO_ETAPA_ENCERRAMENTO,
  SINISTRO_ETAPA_NEGATIVA,
  SINISTRO_ETAPA_REGISTRO,
} from '@/lib/mensagensSinistro';
import type { StatusSinistro } from '@/types/enums';
import type { RegistroHistoricoSinistro, Sinistro } from '@/types/sinistros';

/**
 * A janela "Atualizar etapa" está na tela de verdade? Só quando foi aberta e ainda há um próximo status para oferecer. Sem
 * opções (sinistro encerrado, ou mudado por outra pessoa), a janela some: um erro nesse caso vai para o aviso da página.
 */
export function janelaEtapaVisivel(aberta: boolean, opcoes: readonly StatusSinistro[]): boolean {
  return aberta && opcoes.length > 0;
}

/** Caminhos permitidos (os mesmos do servidor): ABERTO → EM_ANALISE → APROVADO ou NEGADO → ENCERRADO. */
const PROXIMOS: Readonly<Record<StatusSinistro, readonly StatusSinistro[]>> = {
  ABERTO: ['EM_ANALISE'],
  EM_ANALISE: ['APROVADO', 'NEGADO'],
  APROVADO: ['ENCERRADO'],
  NEGADO: ['ENCERRADO'],
  ENCERRADO: [],
};

/**
 * Um erro de "Atualizar etapa" vai para o aviso da página quando a janela NÃO está na tela (ex.: outra pessoa encerrou o
 * sinistro e a janela sumiu). Com a janela visível, o erro aparece dentro dela e não vai para o aviso.
 */
export function deveAvisarErroForaDaJanela(erro: unknown, janelaVisivel: boolean): boolean {
  return erro !== null && erro !== undefined && !janelaVisivel;
}

/** Status para onde o sinistro pode ir agora; vazio quando está encerrado. */
export function proximosStatus(atual: StatusSinistro): readonly StatusSinistro[] {
  return PROXIMOS[atual];
}

/** Situação de uma etapa do progresso. */
export type SituacaoEtapa = 'concluida' | 'atual' | 'pendente';

/** Etapa do "Progresso da Regulação" (desenho 07). */
export interface EtapaProgresso {
  numero: number;
  titulo: string;
  situacao: SituacaoEtapa;
  /** Data e hora em que o sinistro entrou na etapa ("dd/MM/yyyy HH:mm"), pela linha do tempo; nula se ainda não entrou. */
  dataStr: string | null;
  /** Quem fez a mudança que levou o sinistro à etapa (nome do funcionário ou "Seguradora"); nulo se ainda não entrou. */
  autor: string | null;
  /** Observação dessa mudança; nula quando não foi informada ou se a etapa ainda não foi cumprida. */
  observacao: string | null;
  /** Na etapa 3, quando a decisão foi negar. */
  negado: boolean;
  /** Frase de "ainda não aconteceu" (N6): só na etapa pendente; nula nas outras e na etapa 4 de um sinistro negado. */
  fraseAguardando: string | null;
}

/**
 * Frase da etapa que ainda não aconteceu (N6): etapa 2 "Aguardando a análise", etapa 3 "Aguardando autorização", etapa 4
 * "Reparo finalizado..." (sem ela quando o sinistro foi negado, porque seria falso). A etapa 1 nunca é pendente.
 */
function fraseDaEtapaPendente(numero: number, negado: boolean): string | null {
  if (numero === 2) return SINISTRO_ETAPA_AGUARDANDO_ANALISE;
  if (numero === 3) return SINISTRO_ETAPA_AGUARDANDO_APROVACAO;
  if (numero === 4 && !negado) return SINISTRO_ETAPA_AGUARDANDO_ENCERRAMENTO;
  return null;
}

/** Posição de cada status nas quatro etapas (APROVADO e NEGADO são a mesma etapa: a decisão). */
const POSICAO: Readonly<Record<StatusSinistro, number>> = { ABERTO: 1, EM_ANALISE: 2, APROVADO: 3, NEGADO: 3, ENCERRADO: 4 };

/**
 * Quatro etapas do progresso: registro, análise, decisão (aprovação ou negativa) e encerramento. As anteriores à do status
 * atual ficam concluídas; a do status atual, "atual" (no encerramento, concluída); as seguintes, pendentes. Autor, observação
 * e data de cada etapa são os da primeira mudança da linha do tempo que entrou nela. A etapa pendente leva a frase dela
 * (N6); as demais levam frase nula.
 */
export function montarEtapas(status: StatusSinistro, historico: readonly RegistroHistoricoSinistro[]): EtapaProgresso[] {
  const posicaoAtual = POSICAO[status];
  const negado = status === 'NEGADO' || historico.some((registro) => registro.statusNovo === 'NEGADO');
  const titulos = [
    SINISTRO_ETAPA_REGISTRO,
    SINISTRO_ETAPA_ANALISE,
    negado ? SINISTRO_ETAPA_NEGATIVA : SINISTRO_ETAPA_APROVACAO,
    SINISTRO_ETAPA_ENCERRAMENTO,
  ];

  return titulos.map((titulo, indice) => {
    const numero = indice + 1;
    const registro = historico.find((r) => POSICAO[r.statusNovo] === numero);
    let situacao: SituacaoEtapa = 'pendente';
    if (numero < posicaoAtual || (numero === posicaoAtual && status === 'ENCERRADO')) situacao = 'concluida';
    else if (numero === posicaoAtual) situacao = 'atual';
    return {
      numero,
      titulo,
      situacao,
      dataStr: registro?.dataAlteracaoStr ?? null,
      autor: registro?.autor ?? null,
      observacao: registro?.observacao ?? null,
      negado: numero === 3 && negado,
      fraseAguardando: situacao === 'pendente' ? fraseDaEtapaPendente(numero, negado) : null,
    };
  });
}

/** Iniciais do autor para o círculo da linha do tempo ("Carlos Mendes" → "CM"; "Seguradora" → "SE"). */
export function iniciaisAutor(autor: string): string {
  const palavras = autor.trim().split(/\s+/).filter((palavra) => palavra.length > 0);
  if (palavras.length === 0) return '?';
  if (palavras.length === 1) return palavras[0].slice(0, 2).toUpperCase();
  return `${palavras[0][0]}${palavras[palavras.length - 1][0]}`.toUpperCase();
}

/**
 * Código do sinistro, só para exibir: "SIN-{ano da abertura}-{id com 4 dígitos}" (id maior que 4 dígitos aparece inteiro).
 * Não é o número da seguradora: o protocolo é outro campo.
 */
export function codigoSinistro(sinistro: Pick<Sinistro, 'idSinistro' | 'dataAbertura'>): string {
  return formatarCodigoSinistro(sinistro.idSinistro, sinistro.dataAbertura);
}

/** Id do sinistro pela rota: só inteiro positivo; qualquer outra coisa vira nulo. */
export function lerIdSinistro(parametro: string | undefined): number | null {
  if (parametro === undefined || !/^\d{1,9}$/.test(parametro)) return null;
  const id = Number(parametro);
  return id > 0 ? id : null;
}

/** Linha do tempo da mais nova para a mais antiga (o "Histórico de Atualizações" do desenho começa pela mais recente). */
export function historicoMaisRecentePrimeiro(historico: readonly RegistroHistoricoSinistro[]): RegistroHistoricoSinistro[] {
  return [...historico].reverse();
}
