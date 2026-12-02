import type { Pagina } from '@/types/api';

/** Filtro de situação da lista de locadoras (enum SituacaoLocadoraFiltro, como texto). */
export type SituacaoFiltroLocadora = 'TODAS' | 'ATIVAS' | 'DESATIVADAS';

/**
 * Locadora na lista da plataforma (contrato plataforma-locadoras v1: ReturnPlataformaLocadoraVO). Só contagens: nenhum dado
 * de pessoa e nenhum campo da operadora. `ativo` falso = locadora desativada (reversível; não é a exclusão lógica).
 */
export interface LocadoraPlataforma {
  idEmpresa: number;
  nomeFantasia: string;
  razaoSocial: string;
  /** Já formatado pelo servidor. */
  cnpj: string;
  cidade: string;
  uf: string;
  ativo: boolean;
  /** Data de cadastro já formatada pelo servidor. */
  dataCadastro: string;
  totalVeiculos: number;
  totalFuncionariosAtivos: number;
}

/**
 * Detalhe da locadora (ReturnPlataformaLocadoraDetalheVO): a lista mais o contato e o endereço da própria empresa e os
 * números. Os campos de contato e endereço podem vir vazios; a tela mostra o valor ausente nesse caso.
 */
export interface LocadoraPlataformaDetalhe extends LocadoraPlataforma {
  email: string | null;
  telefone: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  totalFuncionariosInativos: number;
  totalClientesAprovados: number;
  totalReservasAbertas: number;
  totalLocacoesAbertas: number;
}

/** Filtro da lista: página base 1, tamanho até 100, situação e busca (opcional, até 60 caracteres). */
export interface FiltroLocadorasPlataforma {
  pagina: number;
  tamanhoPagina: number;
  situacao: SituacaoFiltroLocadora;
  busca?: string;
}

/** Resposta da lista (200 PaginaVO<ReturnPlataformaLocadoraVO>). */
export type RespostaLocadorasPlataforma = Pagina<LocadoraPlataforma>;
