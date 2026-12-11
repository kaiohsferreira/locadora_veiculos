import type { Pagina } from '@/types/api';
import type { CategoriaVeiculo } from '@/types/categorias';

/** Filtro de situação da lista da plataforma (enum SituacaoCategoriaFiltro, como texto). */
export type SituacaoFiltroCategoria = 'TODAS' | 'ATIVAS' | 'DESATIVADAS';

/**
 * Categoria na lista do administrador da plataforma (contrato plataforma-categorias v1: ReturnCategoriaPlataformaVO).
 * `totalVeiculosAtivos` conta os veículos ativos de todas as locadoras; a resposta nunca traz dado de locadora.
 */
export interface CategoriaPlataforma extends CategoriaVeiculo {
  ativa: boolean;
  totalVeiculosAtivos: number;
  /**
   * Quantas locadoras distintas têm veículo ativo nesta categoria (campo aditivo de 11/12/2026). Opcional: sem ele (servidor
   * antigo), a nota de uso não aparece.
   */
  totalLocadoras?: number;
}

/** Filtro da lista da plataforma: página base 1, tamanho até 100 e situação. */
export interface FiltroCategoriasPlataforma {
  pagina: number;
  tamanhoPagina: number;
  situacao: SituacaoFiltroCategoria;
}

/** Resposta da lista da plataforma (200 PaginaVO<ReturnCategoriaPlataformaVO>). */
export type RespostaCategoriasPlataforma = Pagina<CategoriaPlataforma>;
