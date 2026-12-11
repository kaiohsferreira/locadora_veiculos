/**
 * Tipos da gestão de seguros (P9-BE-01, /api/seguros). Quem acessa e quem altera: ver api/seguros.ts. Os nomes seguem
 * exatamente o retorno da API.
 */
import type { Pagina } from './api';

/** Apólice de seguro de um veículo (GET /api/seguros e /api/seguros/{id}, retorno do POST). */
export interface Apolice {
  idSeguro: number;
  idVeiculo: number;
  placaVeiculo: string;
  seguradora: string;
  numeroApolice: string;
  /** Início da vigência, "yyyy-MM-dd". */
  dataInicio: string;
  dataInicioStr: string;
  /** Fim da vigência, "yyyy-MM-dd". */
  dataFim: string;
  dataFimStr: string;
  valorPremio: number;
  valorPremioStr: string;
  cobertura: string | null;
  /** Dias de hoje até o fim da vigência: 0 = vence hoje; negativo = já venceu. Calculado pelo servidor. */
  diasParaVencer: number;
  /** Vence em até 60 dias (0 a 60), para a tela destacar. Calculado pelo servidor. */
  venceEm60Dias: boolean;
  /** Marca do veículo da apólice ("Jeep"). Ausente ou vazia quando o servidor não manda (API publicada antiga). */
  marcaVeiculo?: string | null;
  /** Modelo do veículo da apólice ("Renegade Longitude"). Ausente ou vazio quando o servidor não manda. */
  modeloVeiculo?: string | null;
  /** Locadora da apólice. Vem só no modo consulta da equipe da plataforma (ausente para as locadoras). */
  idLocadora?: number | null;
  /** Nome fantasia da locadora. Vem só no modo consulta da equipe da plataforma. */
  nomeLocadora?: string | null;
}

/** Corpo do POST e do PUT de /api/seguros. */
export interface ApoliceRequisicao {
  idVeiculo: number;
  seguradora: string;
  numeroApolice: string;
  /** "yyyy-MM-dd". */
  dataInicio: string;
  /** "yyyy-MM-dd"; deve ser posterior ao início. */
  dataFim: string;
  valorPremio: number;
  cobertura: string | null;
}

/** Filtros da listagem (query de GET /api/seguros). */
export interface FiltroApolices {
  pagina: number;
  tamanhoPagina: number;
  idVeiculo?: number;
  /** Só as que vencem de hoje até 60 dias. */
  apenasAVencer: boolean;
  /**
   * Locadora escolhida pela equipe da plataforma (`?locadora=`). `null` = "Todas" dentro da equipe (marcador da chave do
   * cache, não vai à query). Ausente fora da equipe: a chave e a URL são as de sempre.
   */
  idLocadora?: number | null;
}

/** Página de apólices, ordenada pelo fim da vigência (as que vencem antes primeiro). */
export type RespostaApolices = Pagina<Apolice>;

/** Veículo encontrado na busca por placa (resumo do GET /api/veiculos). */
export interface VeiculoPlaca {
  idVeiculo: number;
  placa: string;
  marca: string;
  modelo: string;
}
