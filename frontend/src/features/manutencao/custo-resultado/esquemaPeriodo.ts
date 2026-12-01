/**
 * Validação do período da tela 10 com Zod (regra F4: o front valida antes de chamar a API). Os limites são os do servidor
 * (RegrasPeriodoFinanceiro): data inicial não maior que a final e no máximo 366 dias de diferença. O servidor continua
 * sendo a autoridade e responde 400 com os mesmos textos se algo passar.
 */
import { z } from 'zod';
import {
  MENSAGEM_CUSTO_ERRO_DATA_FINAL,
  MENSAGEM_CUSTO_ERRO_DATA_INICIAL,
  MENSAGEM_CUSTO_ERRO_DATA_INVALIDA,
  MENSAGEM_CUSTO_ERRO_INTERVALO,
  mensagemCustoErroLimite,
} from '@/lib/mensagensCustoResultadoFrota';

/** Diferença máxima entre a data inicial e a final, em dias (igual ao limite do painel financeiro). */
export const DIAS_MAXIMOS_PERIODO_CUSTO = 366;

const REGEX_DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MILISSEGUNDOS_POR_DIA = 86_400_000;

/** Data AAAA-MM-DD real (ex.: 2026-02-30 não é). */
export function ehDataIsoReal(valor: string): boolean {
  const partes = REGEX_DATA_ISO.exec(valor);
  if (!partes) return false;
  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

/**
 * Dias entre duas datas AAAA-MM-DD (ate menos de). Conta pelo calendário UTC, sem fuso: 01/11 a 30/11 dá 29. Data
 * invertida dá negativo. Não confere se as datas são reais: quem chama confere antes com `ehDataIsoReal`.
 */
export function diasEntre(de: string, ate: string): number {
  const [anoDe, mesDe, diaDe] = de.split('-').map(Number);
  const [anoAte, mesAte, diaAte] = ate.split('-').map(Number);
  const inicio = Date.UTC(anoDe, mesDe - 1, diaDe);
  const fim = Date.UTC(anoAte, mesAte - 1, diaAte);
  return Math.round((fim - inicio) / MILISSEGUNDOS_POR_DIA);
}

/** Os dois campos já são datas reais: só então a ordem e o limite de dias fazem sentido de comparar. */
function periodoComparavel(valores: { de: string; ate: string }): boolean {
  return ehDataIsoReal(valores.de) && ehDataIsoReal(valores.ate);
}

/** Esquema do seletor de período. Os dois campos são obrigatórios; depois, a ordem e o limite de dias. */
export function criarEsquemaPeriodo() {
  return z
    .object({
      de: z
        .string()
        .refine((valor) => valor !== '', { error: MENSAGEM_CUSTO_ERRO_DATA_INICIAL })
        .refine((valor) => valor === '' || ehDataIsoReal(valor), { error: MENSAGEM_CUSTO_ERRO_DATA_INVALIDA }),
      ate: z
        .string()
        .refine((valor) => valor !== '', { error: MENSAGEM_CUSTO_ERRO_DATA_FINAL })
        .refine((valor) => valor === '' || ehDataIsoReal(valor), { error: MENSAGEM_CUSTO_ERRO_DATA_INVALIDA }),
    })
    .refine((valores) => !periodoComparavel(valores) || diasEntre(valores.de, valores.ate) >= 0, {
      error: MENSAGEM_CUSTO_ERRO_INTERVALO,
      path: ['de'],
    })
    .refine(
      (valores) => {
        if (!periodoComparavel(valores)) return true;
        const dias = diasEntre(valores.de, valores.ate);
        // Período invertido é outro erro (campo de): aqui só entra o limite de dias para um período na ordem certa.
        return dias < 0 || dias <= DIAS_MAXIMOS_PERIODO_CUSTO;
      },
      { error: mensagemCustoErroLimite(DIAS_MAXIMOS_PERIODO_CUSTO), path: ['ate'] },
    );
}

/** Valores do formulário, como o usuário digita (texto AAAA-MM-DD ou vazio). */
export type ValoresPeriodo = z.input<ReturnType<typeof criarEsquemaPeriodo>>;
