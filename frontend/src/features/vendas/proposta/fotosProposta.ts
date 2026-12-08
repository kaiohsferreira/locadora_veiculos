/**
 * Funções puras da galeria do cartão do carro na proposta: a lista de fotos que aparece e o texto de erro.
 * Regras do contrato proposta-compra v2 (galeria_proposta_07_12_2026).
 */
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';
import type { VeiculoAVendaDetalhe } from '@/types/vendas';

/**
 * Fotos que a galeria mostra: a galeria do detalhe quando tem itens; sem ela, só a capa; sem capa, lista vazia.
 * Resposta antiga, sem `fotos`, cai na capa.
 */
export function fotosDoDetalhe(veiculo: Pick<VeiculoAVendaDetalhe, 'fotos' | 'fotoCapa'>): FotoCapaVeiculo[] {
  if (veiculo.fotos && veiculo.fotos.length > 0) return veiculo.fotos;
  return veiculo.fotoCapa ? [veiculo.fotoCapa] : [];
}

/** Texto de erro de fotos do detalhe: o da galeria, senão o da capa. Nulo quando não há erro. */
export function erroDoDetalhe(veiculo: Pick<VeiculoAVendaDetalhe, 'erroFotos' | 'erroFotoCapa'>): string | null {
  return veiculo.erroFotos ?? veiculo.erroFotoCapa ?? null;
}
