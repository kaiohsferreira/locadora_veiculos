import type { OpcaoSelect } from '@/components/ui';
import {
  MENSAGEM_COMPRAS_ETIQUETA_LOCADORA_DESATIVADA,
  mensagemComprasLocadoraForaDaLista,
} from '@/lib/mensagens';
import type { OpcaoLocadoraCompras } from '@/types/plataformaCompras';

/** Opções do filtro de locadora das telas de compras: a desativada leva a marca no próprio rótulo. */
export function opcoesDeLocadora(opcoes: readonly OpcaoLocadoraCompras[]): OpcaoSelect[] {
  return opcoes.map((opcao) => ({
    valor: String(opcao.idLocadora),
    rotulo: opcao.desativada
      ? `${opcao.nomeFantasia} (${MENSAGEM_COMPRAS_ETIQUETA_LOCADORA_DESATIVADA})`
      : opcao.nomeFantasia,
  }));
}

/**
 * Opção extra para a locadora do endereço que NÃO está na lista (desativada, id que não existe ou além das 200 primeiras).
 * Enquanto as opções carregam, não há opção extra. Com a lista carregada ou com erro na carga, o id fora da lista ganha
 * uma opção no fim, selecionada. Id que está na lista, ou sem locadora no endereço, não ganha nada.
 */
export function opcaoLocadoraForaDaLista(
  opcoes: readonly OpcaoLocadoraCompras[],
  idLocadora: number | undefined,
  carregando: boolean,
): OpcaoSelect | undefined {
  if (idLocadora === undefined || carregando) return undefined;
  if (opcoes.some((opcao) => opcao.idLocadora === idLocadora)) return undefined;
  return { valor: String(idLocadora), rotulo: mensagemComprasLocadoraForaDaLista(idLocadora) };
}

/** Opções completas do filtro: as da lista e, se for o caso, a opção extra da locadora do endereço. */
export function opcoesDoFiltroLocadora(
  opcoes: readonly OpcaoLocadoraCompras[],
  idLocadora: number | undefined,
  carregando: boolean,
): OpcaoSelect[] {
  const base = opcoesDeLocadora(opcoes);
  const extra = opcaoLocadoraForaDaLista(opcoes, idLocadora, carregando);
  return extra === undefined ? base : [...base, extra];
}
