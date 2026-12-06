import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import { listarVeiculos } from '@/api/veiculos';
import type { ErroApi, Pagina } from '@/types/api';
import type { FiltroListagemVeiculos, VeiculoRetorno } from '@/types/veiculos';
import { chaveListagemVeiculos } from './chavesVeiculos';

/**
 * Lista paginada da frota para um filtro. Ao trocar de página, de filtro ou de tamanho, mantém a lista anterior na tela
 * até a nova chegar (sem piscar). Erros 4xx não são repetidos automaticamente (regra do QueryClient).
 * `idLocadoraConsulta`: só a equipe da plataforma passa (nulo = "Todas", número = a locadora escolhida; o número também vai
 * no próprio filtro). Quem não é da equipe não passa nada, e a chave fica igual à de antes.
 */
export function useListarVeiculos(
  filtro: FiltroListagemVeiculos,
  idLocadoraConsulta?: number | null,
): UseQueryResult<Pagina<VeiculoRetorno>, ErroApi | Error> {
  return useQuery<Pagina<VeiculoRetorno>, ErroApi | Error>({
    queryKey: chaveListagemVeiculos(filtro, idLocadoraConsulta),
    queryFn: () => listarVeiculos(filtro),
    placeholderData: keepPreviousData,
  });
}
