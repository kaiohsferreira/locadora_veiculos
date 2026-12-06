/**
 * Painel operacional de hoje (GET /api/painel-operacional/hoje, contrato painel-operacional v4). A página de entrada da
 * retirada lê a lista `retiradas`. As telas usam esta função pelo hook do TanStack Query, nunca direto.
 *
 * Os campos da v4 são aditivos. Um servidor anterior não os manda, então a normalização acontece aqui, num lugar só:
 * as telas recebem sempre os campos completos (null, zero ou texto vazio) e nunca escrevem "undefined" nem "NaN".
 */
import { api } from './client';
import type {
  ItemPainelOperacional,
  RespostaPainelOperacionalHoje,
} from '@/types/painelOperacional';

const CAMINHO_PAINEL_HOJE = '/api/painel-operacional/hoje';

/** Item como chega: os campos da v4 podem faltar (servidor anterior). */
type ItemPainelBruto = Omit<ItemPainelOperacional, 'cpfMascarado' | 'categoriaVeiculo' | 'vistoriaPendente'> &
  Partial<Pick<ItemPainelOperacional, 'cpfMascarado' | 'categoriaVeiculo' | 'vistoriaPendente'>>;

/** Resposta como chega: os campos da v4 podem faltar (servidor anterior). */
type RespostaPainelBruta = Omit<
  RespostaPainelOperacionalHoje,
  'retiradas' | 'devolucoes' | 'taxaOcupacaoPercentual' | 'veiculosLocados' | 'totalVeiculos' | 'devolucoesConcluidasHoje' | 'vistoriasPendentes'
> &
  Partial<
    Pick<
      RespostaPainelOperacionalHoje,
      'taxaOcupacaoPercentual' | 'veiculosLocados' | 'totalVeiculos' | 'devolucoesConcluidasHoje' | 'vistoriasPendentes'
    >
  > & {
    retiradas: ItemPainelBruto[];
    devolucoes: ItemPainelBruto[];
  };

function normalizarItem(bruto: ItemPainelBruto): ItemPainelOperacional {
  return {
    ...bruto,
    cpfMascarado: bruto.cpfMascarado ?? null,
    categoriaVeiculo: bruto.categoriaVeiculo ?? '',
    vistoriaPendente: bruto.vistoriaPendente ?? null,
  };
}

function normalizarResposta(bruta: RespostaPainelBruta): RespostaPainelOperacionalHoje {
  return {
    ...bruta,
    retiradas: bruta.retiradas.map(normalizarItem),
    devolucoes: bruta.devolucoes.map(normalizarItem),
    taxaOcupacaoPercentual: bruta.taxaOcupacaoPercentual ?? 0,
    veiculosLocados: bruta.veiculosLocados ?? 0,
    totalVeiculos: bruta.totalVeiculos ?? 0,
    devolucoesConcluidasHoje: bruta.devolucoesConcluidasHoje ?? 0,
    vistoriasPendentes: bruta.vistoriasPendentes ?? 0,
  };
}

/**
 * Retiradas e devoluções previstas para hoje (200 ReturnPainelDiarioVO), normalizadas. Sem `idLocadora` (ou com nulo) a
 * chamada é a de sempre, sem parâmetro. Só a equipe da plataforma manda `idLocadora` (painel-operacional v5); com ele, a
 * query leva o id, e nunca `idLocadora=` vazio.
 */
export async function buscarRetiradasDeHoje(idLocadora?: number | null): Promise<RespostaPainelOperacionalHoje> {
  const resposta =
    idLocadora === undefined || idLocadora === null
      ? await api.get<RespostaPainelBruta>(CAMINHO_PAINEL_HOJE)
      : await api.get<RespostaPainelBruta>(CAMINHO_PAINEL_HOJE, { params: { idLocadora } });
  return normalizarResposta(resposta.data);
}
