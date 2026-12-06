import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listarManutencoes } from '@/api/manutencoes';
import { chaveContagemOrdensPorTipo } from '@/features/manutencao/hooks/chavesCustoResultado';
import {
  ESTADO_FILTROS_MANUTENCAO_INICIAL,
  montarFiltroManutencao,
} from '@/features/manutencao/listagem/filtrosManutencao';
import type { TipoManutencao } from '@/types/enums';

/**
 * Números dos filtros da tabela de ordens. `null` quando a contagem ainda carrega ou falhou: quem mostra não escreve número.
 * `todas` só existe quando as duas contagens existem (é a soma das duas).
 */
export interface ContagemOrdensPorTipo {
  todas: number | null;
  preventivas: number | null;
  corretivas: number | null;
}

/**
 * Total de ordens de um tipo com a busca aplicada. Pede uma linha só (tamanho 1, página 1) e lê só o total. Não depende
 * do filtro selecionado na tela nem da página da tabela. Ao mudar a busca, mantém o número anterior até o novo chegar;
 * em erro devolve nulo, para o número antigo não ficar na tela.
 */
function useTotalDoTipo(tipo: TipoManutencao, buscaAplicada: string, idLocadora?: number | null): number | null {
  const busca = buscaAplicada.trim();
  const consulta = useQuery({
    queryKey: chaveContagemOrdensPorTipo(tipo, busca, idLocadora),
    queryFn: () =>
      listarManutencoes(
        montarFiltroManutencao({ ...ESTADO_FILTROS_MANUTENCAO_INICIAL, tipo, pagina: 1, tamanhoPagina: 1 }, busca),
        idLocadora ?? undefined,
      ),
    placeholderData: keepPreviousData,
  });
  if (consulta.isError) return null;
  const total = consulta.data?.total;
  return typeof total === 'number' && Number.isFinite(total) ? total : null;
}

/** Contagens de Preventivas e Corretivas com a busca aplicada, e Todas como a soma das duas. */
export function useContagemOrdensPorTipo(buscaAplicada: string, idLocadora?: number | null): ContagemOrdensPorTipo {
  const preventivas = useTotalDoTipo('PREVENTIVA', buscaAplicada, idLocadora);
  const corretivas = useTotalDoTipo('CORRETIVA', buscaAplicada, idLocadora);
  return {
    todas: preventivas !== null && corretivas !== null ? preventivas + corretivas : null,
    preventivas,
    corretivas,
  };
}
