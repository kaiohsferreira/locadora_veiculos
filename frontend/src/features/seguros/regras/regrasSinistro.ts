/** Funções puras do detalhe do sinistro (P9-FE-02): próximos status, etapas do progresso, iniciais e leitura do id. */
import type { StatusSinistro } from '@/types/enums';
import type { RegistroHistoricoSinistro } from '@/types/sinistros';

/** Caminhos permitidos (os mesmos do servidor): ABERTO → EM_ANALISE → APROVADO ou NEGADO → ENCERRADO. */
const PROXIMOS: Readonly<Record<StatusSinistro, readonly StatusSinistro[]>> = {
  ABERTO: ['EM_ANALISE'],
  EM_ANALISE: ['APROVADO', 'NEGADO'],
  APROVADO: ['ENCERRADO'],
  NEGADO: ['ENCERRADO'],
  ENCERRADO: [],
};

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
  /** Na etapa 3, quando a decisão foi negar. */
  negado: boolean;
}

/** Posição de cada status nas quatro etapas (APROVADO e NEGADO são a mesma etapa: a decisão). */
const POSICAO: Readonly<Record<StatusSinistro, number>> = { ABERTO: 1, EM_ANALISE: 2, APROVADO: 3, NEGADO: 3, ENCERRADO: 4 };

/**
 * Quatro etapas do progresso: registro, análise, decisão (aprovação ou negativa) e encerramento. As anteriores à do status
 * atual ficam concluídas; a do status atual, "atual" (no encerramento, concluída); as seguintes, pendentes. A data de cada
 * etapa é a do primeiro registro da linha do tempo que entrou nela.
 */
export function montarEtapas(status: StatusSinistro, historico: readonly RegistroHistoricoSinistro[]): EtapaProgresso[] {
  const posicaoAtual = POSICAO[status];
  const negado = status === 'NEGADO' || historico.some((registro) => registro.statusNovo === 'NEGADO');
  const titulos = ['Registro da Ocorrência', 'Análise da Seguradora', negado ? 'Negativa da Seguradora' : 'Aprovação & Reparo', 'Encerramento'];

  return titulos.map((titulo, indice) => {
    const numero = indice + 1;
    const registro = historico.find((r) => POSICAO[r.statusNovo] === numero);
    let situacao: SituacaoEtapa = 'pendente';
    if (numero < posicaoAtual || (numero === posicaoAtual && status === 'ENCERRADO')) situacao = 'concluida';
    else if (numero === posicaoAtual) situacao = 'atual';
    return { numero, titulo, situacao, dataStr: registro?.dataAlteracaoStr ?? null, negado: numero === 3 && negado };
  });
}

/** Iniciais do autor para o círculo da linha do tempo ("Carlos Mendes" → "CM"; "Seguradora" → "SE"). */
export function iniciaisAutor(autor: string): string {
  const palavras = autor.trim().split(/\s+/).filter((palavra) => palavra.length > 0);
  if (palavras.length === 0) return '?';
  if (palavras.length === 1) return palavras[0].slice(0, 2).toUpperCase();
  return `${palavras[0][0]}${palavras[palavras.length - 1][0]}`.toUpperCase();
}

/** Código do sinistro como na seguradora: "SIN-123". */
export function codigoSinistro(idSinistro: number): string {
  return `SIN-${idSinistro}`;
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
