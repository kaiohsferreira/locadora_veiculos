/**
 * Consulta da equipe da plataforma nas telas padrão (contrato consulta-plataforma-telas-padrao v1).
 * Só a equipe recebe estes dados; para os demais, as telas não pedem nada disto.
 */

/** Uma locadora na lista do filtro "Locadora" (GET /api/plataforma/locadoras/opcoes, ReturnPlataformaLocadoraOpcaoVO). */
export interface OpcaoLocadoraConsulta {
  idLocadora: number;
  nomeFantasia: string;
  cidade: string;
  uf: string;
  /** Verdadeiro quando a locadora está desativada (Empresa.Ativo falso). */
  desativada: boolean;
}

/** Resposta de GET /api/plataforma/locadoras/opcoes (ReturnPlataformaLocadoraOpcoesVO). */
export interface RespostaOpcoesLocadorasConsulta {
  itens: OpcaoLocadoraConsulta[];
  truncado: boolean;
  limite: number;
}

/** Dados da locadora exibidos na célula da coluna "Locadora" de uma linha. Cidade, UF e desativada vêm só das opções carregadas. */
export interface LocadoraDaLinha {
  nomeFantasia: string;
  cidade?: string;
  uf?: string;
  desativada?: boolean;
}

/** Campos de locadora que as linhas das telas padrão trazem do servidor (sem cidade, UF nem desativada). */
export interface LocadoraCruaDaLinha {
  idLocadora?: number | null;
  nomeLocadora?: string | null;
}
