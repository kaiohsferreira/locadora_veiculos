/** Tipos do sinistro (P9-BE-02 e P9-BE-03, /api/sinistros). Quem acessa: ver api/sinistros.ts. Os nomes seguem exatamente o retorno da API. */
import type { Pagina } from './api';
import type { StatusSinistro, TipoSinistro } from './enums';

/** Sinistro (GET /api/sinistros/{id}, retorno do PATCH de status e da sincronização). */
export interface Sinistro {
  idSinistro: number;
  idVeiculo: number;
  placaVeiculo: string;
  marcaVeiculo: string;
  modeloVeiculo: string;
  nomeClienteLocacao: string | null;
  idSeguro: number | null;
  numeroApolice: string | null;
  seguradora: string | null;
  idLocacao: number | null;
  dataOcorrencia: string;
  dataOcorrenciaStr: string;
  tipo: TipoSinistro;
  descricao: string | null;
  valorPrejuizo: number | null;
  valorPrejuizoStr: string;
  status: StatusSinistro;
  protocoloSeguradora: string | null;
  dataAbertura: string;
  dataAberturaStr: string;
  avisoSeguradora: string | null;
  /** Locadora do sinistro. Vem só no modo consulta da equipe da plataforma (ausente para as locadoras). */
  idLocadora?: number | null;
  /** Nome fantasia da locadora. Vem só no modo consulta da equipe da plataforma. */
  nomeLocadora?: string | null;
}

/** Um registro da linha do tempo (GET /api/sinistros/{id}/historico), do mais antigo ao mais novo. */
export interface RegistroHistoricoSinistro {
  idSinistroHistorico: number;
  statusAnterior: StatusSinistro | null;
  statusNovo: StatusSinistro;
  origem: 'FUNCIONARIO' | 'SEGURADORA';
  /** Nome do funcionário ou "Seguradora". */
  autor: string;
  observacao: string | null;
  dataAlteracao: string;
  dataAlteracaoStr: string;
}

/** Corpo do PATCH /api/sinistros/{id}/status. */
export interface AlteracaoStatusSinistroRequisicao {
  status: StatusSinistro;
  observacao: string | null;
}

/** Filtros da lista (query de GET /api/sinistros). Sem filtro de veículo na tela, por enquanto. */
export interface FiltroSinistros {
  pagina: number;
  tamanhoPagina: number;
  /** Status pedido na query (`status`, nome do enum). Ausente = todos os status. */
  status?: StatusSinistro;
  /**
   * Locadora escolhida pela equipe da plataforma. `null` = "Todas" dentro da equipe (marcador da chave do cache, não vai
   * à query). Ausente fora da equipe: a chave e a URL são as de sempre.
   */
  idLocadora?: number | null;
}

/** Página de sinistros da locadora (GET /api/sinistros). Na lista, nomeClienteLocacao vem nulo. */
export type RespostaSinistros = Pagina<Sinistro>;
