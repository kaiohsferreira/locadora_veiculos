import {
  MENSAGEM_PLATAFORMA_FILTRO_ATIVAS,
  MENSAGEM_PLATAFORMA_FILTRO_DESATIVADAS,
  MENSAGEM_PLATAFORMA_FILTRO_TODAS,
} from '@/lib/mensagens';
import type { FiltroLocadorasPlataforma, SituacaoFiltroLocadora } from '@/types/plataformaLocadoras';

/** Tamanho da página da lista (o padrão do contrato). */
export const TAMANHO_PAGINA_LOCADORAS = 20;

/** Espera depois da última tecla antes de consultar a busca (uma consulta por pausa, não por tecla). */
export const ATRASO_BUSCA_LOCADORAS_MS = 400;

/** Limite da busca no contrato (até 60 caracteres). */
export const TAMANHO_MAXIMO_BUSCA_LOCADORAS = 60;

/** Filtro inicial: todas, inclusive as desativadas. */
export const SITUACAO_INICIAL_LOCADORAS: SituacaoFiltroLocadora = 'TODAS';

/** Parâmetro da URL que abre o detalhe da locadora (só o id numérico). */
export const PARAMETRO_URL_LOCADORA = 'locadora';

/** Opções do filtro de situação, na ordem da tela. */
export const OPCOES_SITUACAO_LOCADORAS: readonly { valor: SituacaoFiltroLocadora; rotulo: string }[] = [
  { valor: 'TODAS', rotulo: MENSAGEM_PLATAFORMA_FILTRO_TODAS },
  { valor: 'ATIVAS', rotulo: MENSAGEM_PLATAFORMA_FILTRO_ATIVAS },
  { valor: 'DESATIVADAS', rotulo: MENSAGEM_PLATAFORMA_FILTRO_DESATIVADAS },
];

/**
 * Filtro enviado à consulta: página, tamanho fixo, situação e a busca aparada (sem espaços nas pontas e até 60 caracteres).
 * Busca vazia não entra no filtro, para virar parâmetro ausente.
 */
export function montarFiltroLocadoras(
  pagina: number,
  busca: string,
  situacao: SituacaoFiltroLocadora,
): FiltroLocadorasPlataforma {
  const filtro: FiltroLocadorasPlataforma = { pagina, tamanhoPagina: TAMANHO_PAGINA_LOCADORAS, situacao };
  const buscaAparada = busca.trim().slice(0, TAMANHO_MAXIMO_BUSCA_LOCADORAS).trim();
  if (buscaAparada !== '') filtro.busca = buscaAparada;
  return filtro;
}

/** Há algum filtro aplicado (busca ou situação diferente de todas). Muda só a mensagem do estado vazio. */
export function temFiltroLocadoras(busca: string, situacao: SituacaoFiltroLocadora): boolean {
  return busca.trim() !== '' || situacao !== SITUACAO_INICIAL_LOCADORAS;
}

/**
 * Id da locadora lido da URL (`?locadora=ID`). Só inteiro positivo na forma decimal; qualquer outra coisa é ignorada e
 * nenhum dado vai para a URL além do id.
 */
export function idLocadoraDaUrl(valor: string | null): number | null {
  if (valor === null || !/^[1-9]\d{0,9}$/.test(valor)) return null;
  return Number(valor);
}
