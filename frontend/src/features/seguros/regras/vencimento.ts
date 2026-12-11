import {
  SEGUROS_SELO_RENOVACAO,
  SEGUROS_STATUS_VENCENDO,
  SEGUROS_STATUS_VIGENTE,
  SEGUROS_VENCE_HOJE,
  textoFaltam,
  textoVencidaHa,
} from '@/lib/mensagensSeguros';
import type { Apolice } from '@/types/seguros';

/** Tom do status (os mesmos tons da Etiqueta do sistema). */
export type TomVencimento = 'perigo' | 'pendente' | 'sucesso';

/** Status de uma apólice: sempre com texto, nunca só cor (RF-41). */
export interface DescricaoVencimento {
  texto: string;
  tom: TomVencimento;
}

/** Prazo embaixo da vigência ("Faltam N dias"), com destaque quando vence em até 60 dias. */
export interface DescricaoPrazo {
  texto: string;
  destaque: boolean;
}

type DadosVencimento = Pick<Apolice, 'diasParaVencer' | 'venceEm60Dias'>;

/**
 * Status da coluna "Status" (protótipo BoSeguros), a partir do que o servidor calculou (`diasParaVencer` e `venceEm60Dias`),
 * sem refazer a conta com a data do navegador:
 * - negativo: "Vencida há N dias" (perigo);
 * - zero: "Vence hoje" (perigo);
 * - de 1 a 60 (`venceEm60Dias`): "Vencendo" (pendente);
 * - mais de 60: "Vigente" (sucesso).
 */
export function descreverVencimento(apolice: DadosVencimento): DescricaoVencimento {
  const dias = apolice.diasParaVencer;
  if (dias < 0) return { texto: textoVencidaHa(Math.abs(dias)), tom: 'perigo' };
  if (dias === 0) return { texto: SEGUROS_VENCE_HOJE, tom: 'perigo' };
  if (apolice.venceEm60Dias) return { texto: SEGUROS_STATUS_VENCENDO, tom: 'pendente' };
  return { texto: SEGUROS_STATUS_VIGENTE, tom: 'sucesso' };
}

/**
 * Linha embaixo da vigência: "Faltam N dias" enquanto a apólice vale (com "Requer renovação imediata" e em destaque quando
 * vence em até 60 dias), "Vence hoje" no último dia e "Vencida há N dias" depois.
 */
export function descreverPrazo(apolice: DadosVencimento): DescricaoPrazo {
  const dias = apolice.diasParaVencer;
  if (dias < 0) return { texto: textoVencidaHa(Math.abs(dias)), destaque: true };
  if (dias === 0) return { texto: SEGUROS_VENCE_HOJE, destaque: true };
  if (apolice.venceEm60Dias) return { texto: `${textoFaltam(dias)}. ${SEGUROS_SELO_RENOVACAO}`, destaque: true };
  return { texto: textoFaltam(dias), destaque: false };
}

const MILISSEGUNDOS_POR_DIA = 86_400_000;

/** Data "yyyy-MM-dd" em milissegundos (UTC, para a conta de dias não depender do fuso). NaN se a data for inválida. */
function milissegundosDaData(data: string): number {
  const [ano, mes, dia] = data.split('-').map(Number);
  return Date.UTC(ano, mes - 1, dia);
}

/**
 * Parte da vigência já decorrida, de 0 a 100 (%), para a barra da tabela. A duração vem das datas da apólice e o que falta
 * vem do servidor (`diasParaVencer`), assim a barra usa o mesmo "hoje" que o status. Sem duração válida, a barra fica vazia.
 */
export function proporcaoVigenciaDecorrida(apolice: Pick<Apolice, 'dataInicio' | 'dataFim' | 'diasParaVencer'>): number {
  const duracao = Math.round((milissegundosDaData(apolice.dataFim) - milissegundosDaData(apolice.dataInicio)) / MILISSEGUNDOS_POR_DIA);
  if (!Number.isFinite(duracao) || duracao <= 0) return 0;
  const decorrido = duracao - apolice.diasParaVencer;
  return Math.min(100, Math.max(0, Math.round((decorrido / duracao) * 100)));
}
