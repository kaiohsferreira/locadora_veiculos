import {
  MENSAGEM_PLATAFORMA_FILTRO_ATIVAS,
  MENSAGEM_PLATAFORMA_FILTRO_DESATIVADAS,
  MENSAGEM_PLATAFORMA_FILTRO_TODAS,
} from '@/lib/mensagens';
import type { FiltroCategoriasPlataforma, SituacaoFiltroCategoria } from '@/types/plataforma';

/** Tamanho da página da lista (o servidor aceita até 100). */
export const TAMANHO_PAGINA_CATEGORIAS = 20;

/** Filtro inicial da lista: todas, inclusive as desativadas. */
export const SITUACAO_INICIAL_CATEGORIAS: SituacaoFiltroCategoria = 'TODAS';

/** Opções do filtro de situação, na ordem da tela. */
export const OPCOES_SITUACAO_CATEGORIAS: readonly { valor: SituacaoFiltroCategoria; rotulo: string }[] = [
  { valor: 'TODAS', rotulo: MENSAGEM_PLATAFORMA_FILTRO_TODAS },
  { valor: 'ATIVAS', rotulo: MENSAGEM_PLATAFORMA_FILTRO_ATIVAS },
  { valor: 'DESATIVADAS', rotulo: MENSAGEM_PLATAFORMA_FILTRO_DESATIVADAS },
];

/** Filtro enviado à consulta: página, tamanho fixo e situação. */
export function montarFiltroCategorias(pagina: number, situacao: SituacaoFiltroCategoria): FiltroCategoriasPlataforma {
  return { pagina, tamanhoPagina: TAMANHO_PAGINA_CATEGORIAS, situacao };
}

/** Há um filtro aplicado (qualquer situação diferente de todas). Muda só a mensagem do estado vazio. */
export function temFiltroCategorias(situacao: SituacaoFiltroCategoria): boolean {
  return situacao !== SITUACAO_INICIAL_CATEGORIAS;
}
