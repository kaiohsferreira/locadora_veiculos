import type { CargoFuncionario } from '@/types/enums';

/** Tipo da busca de pessoa, decidido pelo servidor (enum TipoBuscaPessoa, como texto). */
export type TipoBuscaPessoa = 'NENHUM' | 'NOME' | 'CPF' | 'EMAIL';

/**
 * Funcionário na busca da plataforma (ReturnPlataformaFuncionarioVO). CPF e e-mail chegam como o servidor manda (mascarados
 * ou completos). `email` pode vir vazio. `locadoraAtiva` falso = a locadora está desativada.
 */
export interface FuncionarioPlataforma {
  idFuncionario: number;
  nome: string;
  cpfMascarado: string;
  matricula: string;
  cargo: CargoFuncionario;
  email: string | null;
  emailMascarado: boolean;
  ativo: boolean;
  idLocadora: number;
  locadoraNomeFantasia: string;
  locadoraAtiva: boolean;
}

/** Resposta da busca de funcionários (200). `limiteAtingido` = passou de 100 linhas: a tela avisa para refinar. */
export interface RespostaBuscaFuncionarios {
  itens: FuncionarioPlataforma[];
  total: number;
  pagina: number;
  tamanhoPagina: number;
  tipoBusca: TipoBuscaPessoa;
  limiteAtingido: boolean;
}

/** Filtros e página da busca de funcionários. O termo vai à parte (só na hora da busca). */
export interface BuscaFuncionariosPlataforma {
  /** Termo digitado e aparado. Ausente = lista aberta, só com os filtros. */
  termo?: string;
  idLocadora?: number;
  cargo?: CargoFuncionario;
  ativo?: boolean;
  pagina: number;
  tamanhoPagina: number;
}

/** Cliente na busca da plataforma (ReturnPlataformaClienteVO). Sem a locadora: só as contagens por situação. */
export interface ClientePlataforma {
  idCliente: number;
  nome: string;
  cpfMascarado: string;
  email: string | null;
  emailMascarado: boolean;
  /** Data de cadastro já formatada pelo servidor. */
  dataCadastro: string;
  vinculosAprovados: number;
  vinculosPendentes: number;
  vinculosRecusados: number;
  /**
   * Ativo = true; bloqueado = false (etapa 2c). O campo pode faltar na resposta (ausente ou nulo): sem ele a tela não diz se o
   * cliente está ativo ou bloqueado, e não oferece ação.
   */
  ativo?: boolean | null;
}

/** Tipo da busca de clientes: só CPF completo ou e-mail completo (o servidor não aceita nome). */
export type TipoBuscaCliente = 'CPF' | 'EMAIL';

/** Resposta da busca de clientes (200): zero ou um item na prática (comparação exata). Sem aviso de mais resultados. */
export interface RespostaBuscaClientes {
  itens: ClientePlataforma[];
  tipoBusca: TipoBuscaCliente;
}
