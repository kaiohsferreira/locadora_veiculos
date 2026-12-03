import { validarPeriodo } from '@/features/plataforma/compartilhado/periodo';
import type { FiltroListaCompras } from '@/types/plataformaCompras';

/**
 * Parâmetros do endereço das telas de compras (aluguéis e vendas): leitura e escrita genéricas, iguais nas duas áreas.
 * Os parâmetros de cada área (situações, gavetas) ficam na pasta da própria área.
 */
export const PARAMETRO_LOCADORA = 'locadora';
export const PARAMETRO_SITUACAO = 'situacao';
/** Filtros de vendas (contrato plataforma-vendas, frontend.parametros_de_endereco). */
export const PARAMETRO_ESTAGIO = 'estagio';
export const PARAMETRO_FORMA = 'forma';
export const PARAMETRO_DE = 'de';
export const PARAMETRO_ATE = 'ate';
export const PARAMETRO_PAGINA = 'pagina';

/**
 * Parâmetros que "Limpar filtros" tira do endereço (o caminho da aba fica). `estagio` e `forma` são os das vendas; nas
 * reservas e locações o parâmetro não existe e tirá-lo não muda nada.
 */
export const PARAMETROS_LIMPAR_FILTROS_COMPRAS: readonly string[] = [
  PARAMETRO_LOCADORA,
  PARAMETRO_SITUACAO,
  PARAMETRO_ESTAGIO,
  PARAMETRO_FORMA,
  PARAMETRO_DE,
  PARAMETRO_ATE,
  PARAMETRO_PAGINA,
];

/** Linhas por página (padrão do contrato: até 20). */
export const TAMANHO_PAGINA_LISTAGEM = 20;
/** Página máxima que a tela pede (o servidor responde 400 para 6). */
export const PAGINA_MAXIMA_LISTAGEM = 5;
/** Linhas que a tela mostra no máximo (5 páginas de 20). O total exibido não passa disso. */
export const LINHAS_MAXIMAS_LISTAGEM = PAGINA_MAXIMA_LISTAGEM * TAMANHO_PAGINA_LISTAGEM;
/** Maior número aceito como código (inteiro do banco). */
export const CODIGO_MAXIMO_LISTAGEM = 2147483647;

const REGEX_DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Inteiro sem zero à esquerda, de 1 a 10 algarismos. O teto de valor é conferido à parte. */
const REGEX_NUMERO_DO_ENDERECO = /^[1-9]\d{0,9}$/;

/**
 * Número do endereço (página, locadora ou id de gaveta): inteiro de 1 a 2147483647, escrito sem zeros à esquerda. É a
 * única regra de número dos parâmetros: a leitura e a limpeza do endereço usam esta função.
 */
export function ehNumeroDoEndereco(texto: string): boolean {
  return REGEX_NUMERO_DO_ENDERECO.test(texto) && Number(texto) <= CODIGO_MAXIMO_LISTAGEM;
}

/** Página do endereço: número do endereço de 1 a 5 (a faixa que a tela pede). */
export function ehPaginaDoEndereco(texto: string): boolean {
  return ehNumeroDoEndereco(texto) && Number(texto) <= PAGINA_MAXIMA_LISTAGEM;
}

/** Data 'yyyy-MM-dd' que existe no calendário (2026-02-30 não existe). */
export function ehDataIsoDoEndereco(texto: string): boolean {
  const casa = REGEX_DATA_ISO.exec(texto);
  if (casa === null) return false;
  const ano = Number(casa[1]);
  const mes = Number(casa[2]);
  const dia = Number(casa[3]);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

/** Página do endereço: 1 a 5. Qualquer outro valor (texto, 0, 6) cai na página 1. */
export function lerPaginaListagem(texto: string | null): number {
  if (texto === null || !ehPaginaDoEndereco(texto)) return 1;
  return Number(texto);
}

/**
 * Id de locadora do endereço: inteiro de 1 a 2147483647 (o mesmo teto do código do banco). Fora disso, vira "todas as
 * locadoras": o servidor recusa um id maior com 400, e o pedido gastaria a cota do operador.
 */
export function lerIdLocadoraListagem(texto: string | null): number | undefined {
  if (texto === null || !ehNumeroDoEndereco(texto)) return undefined;
  return Number(texto);
}

/** Id de gaveta do endereço: inteiro de 1 a 2147483647. Fora disso, a gaveta não abre. */
export function lerIdGavetaListagem(texto: string | null): number | null {
  if (texto === null || !ehNumeroDoEndereco(texto)) return null;
  return Number(texto);
}

/** Situação do endereço: só os valores da lista da aba. Outro valor cai no padrão (todas). */
export function lerSituacaoListagem<S extends string>(texto: string | null, validas: readonly S[]): S | undefined {
  return texto !== null && (validas as readonly string[]).includes(texto) ? (texto as S) : undefined;
}

/**
 * Período do endereço. O par só vale quando as duas datas existem e o período passa na regra do front (de <= ate, até 12
 * meses, anos de 2000 a 2099). Qualquer outra combinação cai no padrão: sem datas, e quem decide é o servidor.
 */
export function lerPeriodoListagem(de: string | null, ate: string | null): { de?: string; ate?: string } {
  if (de === null || ate === null) return {};
  if (!ehDataIsoDoEndereco(de) || !ehDataIsoDoEndereco(ate)) return {};
  return validarPeriodo(de, ate) === null ? { de, ate } : {};
}

/** Estado das telas lido do endereço. Só o que difere do padrão tem valor; o resto é `undefined`. */
export interface EstadoListagem<S extends string> {
  idLocadora: number | undefined;
  situacao: S | undefined;
  de: string | undefined;
  ate: string | undefined;
  pagina: number;
  idGaveta: number | null;
}

/** Lê o endereço para a aba (reservas ou locações): parâmetro da gaveta e lista de situações próprias. */
export function lerEstadoListagem<S extends string>(
  busca: URLSearchParams,
  situacoes: readonly S[],
  parametroGaveta: string,
): EstadoListagem<S> {
  const periodo = lerPeriodoListagem(busca.get(PARAMETRO_DE), busca.get(PARAMETRO_ATE));
  return {
    idLocadora: lerIdLocadoraListagem(busca.get(PARAMETRO_LOCADORA)),
    situacao: lerSituacaoListagem(busca.get(PARAMETRO_SITUACAO), situacoes),
    de: periodo.de,
    ate: periodo.ate,
    pagina: lerPaginaListagem(busca.get(PARAMETRO_PAGINA)),
    idGaveta: lerIdGavetaListagem(busca.get(parametroGaveta)),
  };
}

/** Filtro de uma lista com situação própria (reservas, locações, propostas): a base de compras mais a situação da aba. */
export interface FiltroListaComSituacao<S extends string> extends FiltroListaCompras {
  situacao?: S;
}

/**
 * Filtro enviado à consulta de uma lista de compras: página, tamanho, locadora, situação e o período (só com as duas datas).
 * Sem filtro, o servidor recebe só a página e o tamanho. O tipo sai do próprio corpo: sem conversão.
 */
export function montarFiltroLista<S extends string>(estado: EstadoListagem<S>): FiltroListaComSituacao<S> {
  const filtro: FiltroListaComSituacao<S> = { pagina: estado.pagina, tamanhoPagina: TAMANHO_PAGINA_LISTAGEM };
  if (estado.idLocadora !== undefined) filtro.idLocadora = estado.idLocadora;
  if (estado.situacao !== undefined) filtro.situacao = estado.situacao;
  if (estado.de !== undefined && estado.ate !== undefined) {
    filtro.de = estado.de;
    filtro.ate = estado.ate;
  }
  return filtro;
}

/**
 * Escreve as mudanças no endereço. Valor `undefined` tira o parâmetro; a página 1 nunca vai para o endereço (é o padrão).
 * Os outros parâmetros que não mudaram seguem como estão.
 */
export function montarBuscaListagem(
  atual: URLSearchParams,
  mudancas: Readonly<Partial<Record<string, string | undefined>>>,
): URLSearchParams {
  const proximo = new URLSearchParams(atual);
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor === undefined || valor === '' || (chave === PARAMETRO_PAGINA && valor === '1')) {
      proximo.delete(chave);
    } else {
      proximo.set(chave, valor);
    }
  }
  return proximo;
}

/** Há algum filtro diferente do padrão (escolhe a mensagem do estado vazio). Período sozinho conta. */
export function temFiltroListagem(estado: EstadoListagem<string>): boolean {
  return (
    estado.idLocadora !== undefined || estado.situacao !== undefined || estado.de !== undefined || estado.ate !== undefined
  );
}

/** Página pedida dentro da faixa da lista: 1 a 5. */
export function limitarPaginaListagem(pagina: number): number {
  return Math.min(Math.max(1, pagina), PAGINA_MAXIMA_LISTAGEM);
}
