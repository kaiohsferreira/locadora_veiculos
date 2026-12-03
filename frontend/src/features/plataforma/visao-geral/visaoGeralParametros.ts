import {
  ehDataIsoDoEndereco,
  lerPeriodoListagem,
  montarBuscaListagem,
  PARAMETRO_ATE,
  PARAMETRO_DE,
  PARAMETRO_SITUACAO,
} from '@/features/plataforma/compartilhado/parametrosListagem';
import { PARAMETRO_ESTAGIO } from '@/features/plataforma/vendas/listagem/parametros';
import { PARAMETRO_URL_SITUACAO } from '@/features/plataforma/locadoras/listagem/parametros';
import { CAMINHOS } from '@/routes/caminhos';
import type {
  EstagioDocumentacaoVenda,
  PeriodoCompras,
  SituacaoLocacao,
  SituacaoPropostaCompra,
  SituacaoReserva,
} from '@/types/plataformaCompras';

/**
 * Parâmetros da visão da plataforma. Cada link da visão é montado AQUI, com as constantes de cada lista (a situação, o
 * estágio e as datas), e o teste de ida e volta lê o endereço pela função de leitura da lista de destino.
 */

/** Estado do link da visão geral: a tela de destino sabe que a entrada veio daqui (o foco vai ao título dela). */
export const ESTADO_ORIGEM_VISAO = { origemVisao: true } as const;

/** Período que a visão lê do endereço (`de` e `ate` só valem juntos e dentro da regra; o resto cai no padrão). */
export function lerPeriodoVisao(busca: URLSearchParams): PeriodoCompras {
  return lerPeriodoListagem(busca.get(PARAMETRO_DE), busca.get(PARAMETRO_ATE));
}

/** Endereço de uma lista: o caminho mais os parâmetros que têm valor (`undefined` não entra). */
export function montarEnderecoLista(caminho: string, parametros: Readonly<Record<string, string | undefined>>): string {
  const texto = montarBuscaListagem(new URLSearchParams(), parametros).toString();
  return texto === '' ? caminho : `${caminho}?${texto}`;
}

/**
 * Datas do período que o servidor devolveu, para o link "no período". As duas datas entram só se as duas forem datas válidas
 * do endereço: se uma falhar, nenhuma entra, e a lista de destino aplica e mostra o período que valeu. Na seção "Agora" não
 * se passa período.
 */
function parametrosDoPeriodo(periodo: PeriodoCompras | undefined): Record<string, string | undefined> {
  const de = periodo?.de;
  const ate = periodo?.ate;
  if (de === undefined || ate === undefined || !ehDataIsoDoEndereco(de) || !ehDataIsoDoEndereco(ate)) return {};
  return { [PARAMETRO_DE]: de, [PARAMETRO_ATE]: ate };
}

export function destinoLocadoras(situacao: 'ATIVAS' | 'DESATIVADAS'): string {
  return montarEnderecoLista(CAMINHOS.plataformaLocadoras, { [PARAMETRO_URL_SITUACAO]: situacao });
}

export function destinoReservas(situacao: SituacaoReserva | undefined, periodo?: PeriodoCompras): string {
  return montarEnderecoLista(CAMINHOS.plataformaAlugueisReservas, {
    [PARAMETRO_SITUACAO]: situacao,
    ...parametrosDoPeriodo(periodo),
  });
}

export function destinoLocacoes(situacao: SituacaoLocacao | undefined, periodo?: PeriodoCompras): string {
  return montarEnderecoLista(CAMINHOS.plataformaAlugueisLocacoes, {
    [PARAMETRO_SITUACAO]: situacao,
    ...parametrosDoPeriodo(periodo),
  });
}

export function destinoVendas(estagio: EstagioDocumentacaoVenda | undefined, periodo?: PeriodoCompras): string {
  return montarEnderecoLista(CAMINHOS.plataformaVendasSeminovos, {
    [PARAMETRO_ESTAGIO]: estagio,
    ...parametrosDoPeriodo(periodo),
  });
}

export function destinoPropostas(situacao: SituacaoPropostaCompra | undefined, periodo?: PeriodoCompras): string {
  return montarEnderecoLista(CAMINHOS.plataformaVendasPropostas, {
    [PARAMETRO_SITUACAO]: situacao,
    ...parametrosDoPeriodo(periodo),
  });
}
