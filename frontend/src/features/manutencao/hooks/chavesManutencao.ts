import type { QueryKey } from '@tanstack/react-query';
import type { FiltroManutencao } from '@/types/manutencao';

/**
 * Família das consultas de manutenção. Abrir ou encerrar uma ordem invalida esta raiz, o que atualiza a lista, o resumo
 * e os alertas. As chaves ficam aqui, num arquivo próprio, como as da frota.
 */
export const CHAVE_MANUTENCOES = 'manutencoes';

/** Raiz de todas as consultas de manutenção: usada nas invalidações. */
export function chaveFamiliaManutencao(): QueryKey {
  return [CHAVE_MANUTENCOES];
}

/**
 * Parte da chave que diz a locadora da equipe da plataforma: nada sem a consulta (locadoras: chave igual à de antes); null
 * para "Todas"; o número para uma locadora. Assim "Todas" e cada locadora não dividem cache.
 */
function parteLocadoraDaChave(idLocadora: number | null | undefined): readonly { idLocadora: number | null }[] {
  return idLocadora === undefined ? [] : [{ idLocadora }];
}

/** Listagem de ordens para um filtro. Cada combinação de página, tamanho, busca, tipo, situação e veículo tem a sua chave. */
export function chaveListagemManutencoes(filtro: FiltroManutencao, idLocadora?: number | null): QueryKey {
  return [CHAVE_MANUTENCOES, 'lista', filtro, ...parteLocadoraDaChave(idLocadora)];
}

/** Números do cabeçalho (OS Ativas e Custo Mês). */
export function chaveResumoManutencao(idLocadora?: number | null): QueryKey {
  return [CHAVE_MANUTENCOES, 'resumo', ...parteLocadoraDaChave(idLocadora)];
}

/** Alertas de revisão (cartões). */
export function chaveAlertasRevisao(idLocadora?: number | null): QueryKey {
  return [CHAVE_MANUTENCOES, 'alertas', ...parteLocadoraDaChave(idLocadora)];
}

/** Lista completa de veículos do seletor do modal de abrir ordem. */
export function chaveVeiculosParaOrdem(): QueryKey {
  return [CHAVE_MANUTENCOES, 'veiculos-ordem'];
}
