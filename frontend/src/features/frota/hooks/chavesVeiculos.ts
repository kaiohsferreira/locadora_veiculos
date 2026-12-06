import type { QueryKey } from '@tanstack/react-query';
import type { FiltroListagemVeiculos } from '@/types/veiculos';

/**
 * Família de chaves dos veículos na frota. As mutações de veículo (cadastro, edição, remoção de foto e fim de lote de
 * fotos) invalidam esta raiz, o que atualiza o detalhe, as fotos e as listas que mostram a capa.
 * As chaves ficam aqui, num arquivo próprio, para os hooks não dependerem uns dos outros.
 */
export const CHAVE_VEICULOS = 'veiculos';

/** Família das categorias (lista do seletor). Global: não depende de locadora. */
export const CHAVE_CATEGORIAS = 'categorias';

/** Raiz de todos os veículos: usada nas invalidações. */
export function chaveFamiliaVeiculos(): QueryKey {
  return [CHAVE_VEICULOS];
}

/** Consulta de um veículo pelo id. Sem id, a chave fica sem veículo (a consulta não roda). */
export function chaveVeiculo(idVeiculo: number | null): QueryKey {
  return [CHAVE_VEICULOS, 'detalhe', idVeiculo];
}

/**
 * Lista de fotos de um veículo. Leva só o id: a URL assinada nunca entra na chave. Sem id (cadastro), a consulta
 * fica desligada.
 */
export function chaveFotosVeiculo(idVeiculo: number | null): QueryKey {
  return [CHAVE_VEICULOS, 'fotos', idVeiculo];
}

/** Lista de categorias para o seletor. */
export function chaveCategorias(): QueryKey {
  return [CHAVE_CATEGORIAS, 'lista'];
}

/**
 * Listagem de veículos (telas 11 e 12) para um filtro. Cada combinação de página, tamanho, status, categoria e busca tem
 * a sua chave; fica sob a raiz dos veículos, então as mutações também a atualizam.
 * `idLocadoraConsulta` vem só da equipe da plataforma: sem ele (quem não é da equipe) a chave fica igual à de sempre; com
 * ele, "Todas" (nulo) e cada locadora têm chaves separadas.
 */
export function chaveListagemVeiculos(filtro: FiltroListagemVeiculos, idLocadoraConsulta?: number | null): QueryKey {
  if (idLocadoraConsulta === undefined) return [CHAVE_VEICULOS, 'lista', filtro];
  return [CHAVE_VEICULOS, 'lista', filtro, { idLocadora: idLocadoraConsulta }];
}
