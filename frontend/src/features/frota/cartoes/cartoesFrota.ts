/**
 * Contagem das pílulas de situação da tela 11 (Gestão de Frota). Função pura, sem React.
 *
 * Os cartões de resumo saíram da tela (o protótipo mostra a lista direto): só as pílulas usam este módulo.
 */
import type { FrotaPorSituacao } from '@/types/painel';
import type { StatusVeiculo } from '@/types/enums';

/**
 * Contagem de cada pílula: a chave vazia é "Todos" (soma dos status de `frotaPorSituacao`); as outras são o status.
 * Sem a lista (carregando ou erro), devolve nulo e a tela mostra o valor ausente.
 */
export function contarPilulasFrota(
  frotaPorSituacao: readonly FrotaPorSituacao[] | undefined,
): Record<StatusVeiculo | '', number> | null {
  if (frotaPorSituacao === undefined) return null;
  const contagem: Record<StatusVeiculo | '', number> = {
    '': 0,
    DISPONIVEL: 0,
    RESERVADO: 0,
    LOCADO: 0,
    MANUTENCAO: 0,
    VENDIDO: 0,
    BAIXADO: 0,
  };
  for (const item of frotaPorSituacao) {
    contagem[item.situacao] += item.quantidade;
    contagem[''] += item.quantidade;
  }
  return contagem;
}
