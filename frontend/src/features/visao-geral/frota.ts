/**
 * Situação da frota (tela 39, desenho novo): lista de linhas com quantidade e percentual de cada situação em operação.
 * Função pura, sem React. O desenho novo não tem gráfico: a barra de cada linha é só a proporção do total.
 */
import { ROTULO_STATUS_VEICULO, type StatusVeiculo } from '@/types/enums';
import type { FrotaPorSituacao } from '@/types/painel';

/**
 * Ordem das linhas, como no desenho: disponíveis, reservados, locados e em manutenção. Vendido e baixado não entram:
 * o total é a frota em operação (a mesma conta do cartão de ocupação do servidor).
 */
export const ORDEM_SITUACOES_FROTA: readonly StatusVeiculo[] = ['DISPONIVEL', 'RESERVADO', 'LOCADO', 'MANUTENCAO'];

/** Uma linha da situação da frota. Situação sem veículo sai com quantidade zero, para a lista não mudar de tamanho. */
export interface LinhaSituacaoFrota {
  situacao: StatusVeiculo;
  rotulo: string;
  quantidade: number;
  /** Percentual do total (0 quando o total é zero). */
  percentual: number;
}

/**
 * Linhas da frota em operação, na ordem fixa. Soma as quantidades de uma mesma situação, se o servidor mandar repetida.
 * Vendido e baixado não entram nem no total nem nas linhas.
 */
export function montarLegendaFrota(frota: readonly FrotaPorSituacao[]): LinhaSituacaoFrota[] {
  const quantidades = new Map<StatusVeiculo, number>();
  for (const item of frota) {
    quantidades.set(item.situacao, (quantidades.get(item.situacao) ?? 0) + item.quantidade);
  }
  const total = ORDEM_SITUACOES_FROTA.reduce((soma, situacao) => soma + (quantidades.get(situacao) ?? 0), 0);

  return ORDEM_SITUACOES_FROTA.map((situacao) => {
    const quantidade = quantidades.get(situacao) ?? 0;
    return {
      situacao,
      rotulo: ROTULO_STATUS_VEICULO[situacao],
      quantidade,
      percentual: total > 0 ? (quantidade * 100) / total : 0,
    };
  });
}
