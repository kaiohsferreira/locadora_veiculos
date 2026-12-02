import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import {
  alterarSituacaoClientePlataforma,
  alterarSituacaoFuncionarioPlataforma,
  buscarClientesPlataforma,
  buscarFuncionariosPlataforma,
} from '@/api/plataformaUsuarios';
import type { ErroApi } from '@/types/api';
import type { RespostaBuscaClientes, RespostaBuscaFuncionarios } from '@/types/plataformaUsuarios';
import { montarBuscaFuncionarios, type FiltrosFuncionarios } from '../listagem/parametros';

/** Família dos funcionários da plataforma. */
export const CHAVE_PLATAFORMA_FUNCIONARIOS = 'plataformaUsuariosFuncionarios';
/** Família dos clientes da plataforma. */
export const CHAVE_PLATAFORMA_CLIENTES = 'plataformaUsuariosClientes';

/**
 * Estado da busca de funcionários. O TERMO NÃO ENTRA NA CHAVE DE CACHE: a chave leva só o contador da busca (`buscaId`),
 * a página e os filtros. O termo chega à consulta por fora, e a consulta não guarda nada depois que a tela sai (gcTime zero).
 */
export interface BuscaFuncionariosAtiva {
  buscaId: number;
  termo: string | undefined;
  pagina: number;
  filtros: FiltrosFuncionarios;
}

/** Lista de funcionários da busca em tela (POST). Sem termo, é a lista aberta. */
export function useFuncionariosPlataforma(busca: BuscaFuncionariosAtiva): UseQueryResult<RespostaBuscaFuncionarios, ErroApi | Error> {
  const { buscaId, termo, pagina, filtros } = busca;
  return useQuery<RespostaBuscaFuncionarios, ErroApi | Error>({
    queryKey: [
      CHAVE_PLATAFORMA_FUNCIONARIOS,
      'busca',
      { buscaId, pagina, idLocadora: filtros.idLocadora, cargo: filtros.cargo, situacao: filtros.situacao },
    ],
    queryFn: () => buscarFuncionariosPlataforma(montarBuscaFuncionarios(pagina, termo, filtros)),
    placeholderData: keepPreviousData,
    gcTime: 0,
  });
}

/** Estado da busca de clientes: sem termo não há consulta (nenhuma chamada). */
export interface BuscaClientesAtiva {
  buscaId: number;
  termo: string | undefined;
}

/** Resultado da busca de clientes em tela (POST). Desabilitada sem termo. */
export function useClientesPlataforma(busca: BuscaClientesAtiva): UseQueryResult<RespostaBuscaClientes, ErroApi | Error> {
  const { buscaId, termo } = busca;
  return useQuery<RespostaBuscaClientes, ErroApi | Error>({
    queryKey: [CHAVE_PLATAFORMA_CLIENTES, 'busca', { buscaId }],
    queryFn: () => buscarClientesPlataforma(termo ?? ''),
    enabled: termo !== undefined,
    gcTime: 0,
  });
}

/** Variáveis da troca de situação do funcionário (ativo = false desativa, true reativa). */
export interface VariaveisSituacaoFuncionario {
  idFuncionario: number;
  ativo: boolean;
}

/** Desativa ou reativa o acesso (204). Ao dar certo, a família dos funcionários é invalidada: a consulta em tela é refeita. */
export function useAlterarSituacaoFuncionario(): UseMutationResult<void, ErroApi | Error, VariaveisSituacaoFuncionario> {
  const queryClient = useQueryClient();
  return useMutation<void, ErroApi | Error, VariaveisSituacaoFuncionario>({
    mutationFn: ({ idFuncionario, ativo }) => alterarSituacaoFuncionarioPlataforma(idFuncionario, ativo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [CHAVE_PLATAFORMA_FUNCIONARIOS] }),
  });
}

/** Variáveis do bloqueio do cliente (ativo = false bloqueia, true desbloqueia). */
export interface VariaveisSituacaoCliente {
  idCliente: number;
  ativo: boolean;
}

/**
 * Bloqueia ou desbloqueia o cliente (204). Ao dar certo, só o campo `ativo` da linha do cliente muda nas buscas guardadas
 * no cache: a busca NÃO é refeita. Cada busca do POST gasta o teto de 5 por minuto e 100 por dia do operador; refazê-la
 * depois de cada ação esgotaria o teto e deixaria a linha com o estado antigo.
 */
export function useAlterarSituacaoCliente(): UseMutationResult<void, ErroApi | Error, VariaveisSituacaoCliente> {
  const queryClient = useQueryClient();
  return useMutation<void, ErroApi | Error, VariaveisSituacaoCliente>({
    mutationFn: ({ idCliente, ativo }) => alterarSituacaoClientePlataforma(idCliente, ativo),
    onSuccess: (_resultado, { idCliente, ativo }) => {
      queryClient.setQueriesData<RespostaBuscaClientes>({ queryKey: [CHAVE_PLATAFORMA_CLIENTES, 'busca'] }, (anterior) =>
        anterior === undefined
          ? undefined
          : {
              ...anterior,
              itens: anterior.itens.map((cliente) => (cliente.idCliente === idCliente ? { ...cliente, ativo } : cliente)),
            },
      );
    },
  });
}
