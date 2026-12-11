import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { alterarSituacaoLocadora, buscarLocadoraPlataforma, listarLocadorasPlataforma } from '@/api/plataformaLocadoras';
import { CHAVE_VISAO_GERAL_PLATAFORMA } from '@/features/plataforma/visao-geral/useVisaoGeralPlataforma';
import type { ErroApi } from '@/types/api';
import type {
  FiltroLocadorasPlataforma,
  LocadoraPlataformaDetalhe,
  RespostaLocadorasPlataforma,
} from '@/types/plataformaLocadoras';

/** Família das locadoras da plataforma: a lista e os detalhes ficam sob esta raiz, e a troca de situação invalida a raiz. */
export const CHAVE_PLATAFORMA_LOCADORAS = 'plataformaLocadoras';

/**
 * Lista paginada. Ao trocar de página ou de filtro, mantém a lista anterior na tela até a nova chegar. Erros 4xx não são
 * repetidos automaticamente (regra do QueryClient).
 */
export function useLocadorasPlataforma(
  filtro: FiltroLocadorasPlataforma,
): UseQueryResult<RespostaLocadorasPlataforma, ErroApi | Error> {
  return useQuery<RespostaLocadorasPlataforma, ErroApi | Error>({
    queryKey: [CHAVE_PLATAFORMA_LOCADORAS, 'lista', filtro],
    queryFn: () => listarLocadorasPlataforma(filtro),
    placeholderData: keepPreviousData,
  });
}

/** Detalhe de uma locadora. Sem id (null), não consulta. */
export function useDetalheLocadoraPlataforma(
  idEmpresa: number | null,
): UseQueryResult<LocadoraPlataformaDetalhe, ErroApi | Error> {
  return useQuery<LocadoraPlataformaDetalhe, ErroApi | Error>({
    queryKey: [CHAVE_PLATAFORMA_LOCADORAS, 'detalhe', idEmpresa],
    // Sem id não há consulta: skipToken em vez de uma exceção (nenhuma mensagem técnica no código).
    queryFn: idEmpresa === null ? skipToken : () => buscarLocadoraPlataforma(idEmpresa),
    enabled: idEmpresa !== null,
  });
}

/**
 * Detalhe usado pela confirmação de desativar. Os números da confirmação precisam ser os do momento: ao abrir, a leitura
 * sempre sai de novo (staleTime zero e refetchOnMount always), sem aceitar o cache da gaveta.
 */
export function useDetalheLocadoraParaConfirmacao(
  idEmpresa: number | null,
): UseQueryResult<LocadoraPlataformaDetalhe, ErroApi | Error> {
  return useQuery<LocadoraPlataformaDetalhe, ErroApi | Error>({
    queryKey: [CHAVE_PLATAFORMA_LOCADORAS, 'detalhe', idEmpresa],
    queryFn: idEmpresa === null ? skipToken : () => buscarLocadoraPlataforma(idEmpresa),
    enabled: idEmpresa !== null,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/** Variáveis da troca de situação: a locadora e a situação pedida (ativo = true reativa, false desativa). */
export interface VariaveisSituacaoLocadora {
  idEmpresa: number;
  ativo: boolean;
}

/**
 * Desativa ou reativa a locadora (204). Ao dar certo, invalida a família inteira (a lista e os detalhes, inclusive os que
 * estão na gaveta e na confirmação), e o envio espera essa releitura, como antes: a linha muda antes de o botão voltar.
 * A visão geral (de onde vem a contagem do cabeçalho) é invalidada sem espera (`void`): a contagem atualiza em segundo
 * plano e nunca segura o estado de envio.
 */
export function useAlterarSituacaoLocadora(): UseMutationResult<void, ErroApi | Error, VariaveisSituacaoLocadora> {
  const queryClient = useQueryClient();
  return useMutation<void, ErroApi | Error, VariaveisSituacaoLocadora>({
    mutationFn: ({ idEmpresa, ativo }) => alterarSituacaoLocadora(idEmpresa, ativo),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [CHAVE_VISAO_GERAL_PLATAFORMA] });
      return queryClient.invalidateQueries({ queryKey: [CHAVE_PLATAFORMA_LOCADORAS] });
    },
  });
}
