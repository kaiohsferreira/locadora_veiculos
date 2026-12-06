import { PARAMETRO_LOCADORA_CONSULTA } from '@/features/consulta-plataforma/locadoraDaUrl';
import type { FiltroApolices } from '@/types/seguros';

/** 20 apólices por página (o padrão do servidor). */
export const TAMANHO_PAGINA_SEGUROS = 20;

/** Opções do seletor "Itens por página" (o servidor aceita até 100). */
export const OPCOES_ITENS_POR_PAGINA: readonly number[] = [10, 20, 50];

/** Filtros da tela, como ficam no endereço: o veículo leva a placa junto, para a etiqueta não precisar de outra consulta. */
export interface EstadoFiltrosSeguros {
  pagina: number;
  /** Itens por página (uma das OPCOES_ITENS_POR_PAGINA). */
  tamanhoPagina: number;
  apenasAVencer: boolean;
  veiculo: { idVeiculo: number; placa: string } | null;
  /**
   * Locadora escolhida pela equipe da plataforma. Não vem do `lerFiltrosSeguros`: a tela o põe a partir da consulta da
   * plataforma (que só existe para a equipe), e ele volta ao endereço como `locadora=ID`.
   */
  idLocadora?: number | null;
}

/** Inteiro positivo do endereço; qualquer outra coisa é ignorada. */
function inteiroPositivo(texto: string | null): number | null {
  if (texto === null || !/^\d{1,9}$/.test(texto)) return null;
  const numero = Number(texto);
  return numero >= 1 ? numero : null;
}

/** Lê os filtros do endereço (`?veiculo=7&placa=ABC1D23&aVencer=1&pagina=2&itens=50`). Valor inválido é ignorado. */
export function lerFiltrosSeguros(parametros: URLSearchParams): EstadoFiltrosSeguros {
  const idVeiculo = inteiroPositivo(parametros.get('veiculo'));
  const placa = (parametros.get('placa') ?? '').trim();
  const itens = inteiroPositivo(parametros.get('itens'));
  return {
    pagina: inteiroPositivo(parametros.get('pagina')) ?? 1,
    tamanhoPagina: itens !== null && OPCOES_ITENS_POR_PAGINA.includes(itens) ? itens : TAMANHO_PAGINA_SEGUROS,
    apenasAVencer: parametros.get('aVencer') === '1',
    veiculo: idVeiculo !== null ? { idVeiculo, placa } : null,
  };
}

/** Escreve os filtros no endereço: só o que está ativo, e a página quando não é a primeira. */
export function escreverFiltrosSeguros(estado: EstadoFiltrosSeguros): URLSearchParams {
  const parametros = new URLSearchParams();
  if (typeof estado.idLocadora === 'number') parametros.set(PARAMETRO_LOCADORA_CONSULTA, String(estado.idLocadora));
  if (estado.veiculo !== null) {
    parametros.set('veiculo', String(estado.veiculo.idVeiculo));
    if (estado.veiculo.placa) parametros.set('placa', estado.veiculo.placa);
  }
  if (estado.apenasAVencer) parametros.set('aVencer', '1');
  if (estado.pagina > 1) parametros.set('pagina', String(estado.pagina));
  if (estado.tamanhoPagina !== TAMANHO_PAGINA_SEGUROS) parametros.set('itens', String(estado.tamanhoPagina));
  return parametros;
}

/** Filtro da API a partir do estado da tela. */
export function montarFiltroApolices(estado: EstadoFiltrosSeguros): FiltroApolices {
  const filtro: FiltroApolices = {
    pagina: estado.pagina,
    tamanhoPagina: estado.tamanhoPagina,
    apenasAVencer: estado.apenasAVencer,
  };
  if (estado.veiculo !== null) filtro.idVeiculo = estado.veiculo.idVeiculo;
  // Ausente fora da equipe (chave de hoje); `null` = "Todas" na equipe, marcador da chave. Só um número vai à query.
  if (estado.idLocadora !== undefined) filtro.idLocadora = estado.idLocadora;
  return filtro;
}
