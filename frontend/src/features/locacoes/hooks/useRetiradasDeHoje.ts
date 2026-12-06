import { useQuery } from '@tanstack/react-query';
import { buscarRetiradasDeHoje } from '@/api/painelOperacional';
import { chaveRetiradasDeHoje } from './chavesPainelOperacional';

/**
 * Chave da lista de hoje. Sem `idLocadora` (não passado), é a chave de sempre. Com ele (a equipe da plataforma), entra o
 * id, ou null para "Todas", para as locadoras não dividirem o cache. A família `['painel-operacional']` continua valendo
 * para as invalidações.
 */
function chaveDaLista(idLocadora: number | null | undefined) {
  if (idLocadora === undefined) return chaveRetiradasDeHoje();
  return [...chaveRetiradasDeHoje(), idLocadora];
}

/**
 * Consulta da lista de retiradas de hoje. staleTime 0: a lista é buscada a cada abertura da página de entrada, para não
 * mostrar como reserva o que já virou locação (locacao.contract.json, pagina_de_entrada_da_retirada.atualizacao).
 * `idLocadora` só vem da tela 15 na visão da equipe da plataforma (painel-operacional v5); as outras telas não passam nada.
 */
export function opcoesRetiradasDeHoje(idLocadora?: number | null) {
  return {
    queryKey: chaveDaLista(idLocadora),
    queryFn: () => buscarRetiradasDeHoje(idLocadora),
    retry: false as const,
    staleTime: 0,
  };
}

export function useRetiradasDeHoje(idLocadora?: number | null) {
  return useQuery(opcoesRetiradasDeHoje(idLocadora));
}
