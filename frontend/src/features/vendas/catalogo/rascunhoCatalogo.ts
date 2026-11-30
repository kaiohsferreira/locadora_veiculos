import { filtroParaCampos, type CamposFiltro } from '@/features/vendas/catalogo/filtrosCatalogo';
import type { FiltroCatalogo } from '@/types/vendas';

/**
 * Rascunho dos campos ao abrir ou fechar a janela de filtros (celular), sem aplicar. Os campos vêm do filtro que está
 * valendo (o do endereço), para que um valor digitado e não aplicado não sobreviva a essa troca. A marca é a da busca
 * rápida: a pessoa pode ter digitado e ainda não enviado, então ela se mantém.
 */
export function rascunhoDaJanela(filtro: FiltroCatalogo, campos: CamposFiltro): CamposFiltro {
  return { ...filtroParaCampos(filtro), marca: campos.marca };
}
