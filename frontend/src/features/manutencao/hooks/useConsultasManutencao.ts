import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { buscarResumoManutencao, listarAlertasRevisao, listarManutencoes } from '@/api/manutencoes';
import type { ErroApi, Pagina } from '@/types/api';
import type {
  AlertasRevisaoRetorno,
  FiltroManutencao,
  ManutencaoListaRetorno,
  ResumoManutencaoRetorno,
} from '@/types/manutencao';
import { chaveAlertasRevisao, chaveListagemManutencoes, chaveResumoManutencao } from '@/features/manutencao/hooks/chavesManutencao';

/**
 * Listagem paginada de ordens para um filtro. Ao trocar de página ou de filtro, mantém a lista anterior na tela até a
 * nova chegar (sem piscar). Erros 4xx não são repetidos automaticamente (regra do QueryClient). `idLocadora` é a
 * locadora da equipe da plataforma (null = todas); fora da equipe fica ausente.
 */
export function useListarManutencoes(
  filtro: FiltroManutencao,
  idLocadora?: number | null,
): UseQueryResult<Pagina<ManutencaoListaRetorno>, ErroApi | Error> {
  return useQuery<Pagina<ManutencaoListaRetorno>, ErroApi | Error>({
    queryKey: chaveListagemManutencoes(filtro, idLocadora),
    queryFn: () => listarManutencoes(filtro, idLocadora ?? undefined),
    placeholderData: keepPreviousData,
  });
}

/** Números do cabeçalho: OS Ativas e Custo Mês. */
export function useResumoManutencao(idLocadora?: number | null): UseQueryResult<ResumoManutencaoRetorno, ErroApi | Error> {
  return useQuery<ResumoManutencaoRetorno, ErroApi | Error>({
    queryKey: chaveResumoManutencao(idLocadora),
    queryFn: () => buscarResumoManutencao(idLocadora ?? undefined),
  });
}

/** Veículos que pedem revisão (cartões do topo da tela). */
export function useAlertasRevisao(idLocadora?: number | null): UseQueryResult<AlertasRevisaoRetorno, ErroApi | Error> {
  return useQuery<AlertasRevisaoRetorno, ErroApi | Error>({
    queryKey: chaveAlertasRevisao(idLocadora),
    queryFn: () => listarAlertasRevisao(idLocadora ?? undefined),
  });
}
