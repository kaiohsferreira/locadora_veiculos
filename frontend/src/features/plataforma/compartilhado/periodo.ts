/**
 * Validação do período das telas de compras. Espelha a regra do servidor (RegrasPeriodoPlataforma): as duas datas ou
 * nenhuma; de <= ate; ate <= de + 12 meses - 1 dia; anos de 2000 a 2099. O front NÃO escolhe período padrão: quem decide
 * é o servidor, que devolve o período aplicado.
 */

export const ANO_MINIMO_PERIODO = 2000;
export const ANO_MAXIMO_PERIODO = 2099;
export const MESES_PERIODO_MAXIMO = 12;

/** Erro do período. INCOMPLETO: só uma data. INTERVALO: de depois de ate. LIMITE: passa de 12 meses. FAIXA: data inválida ou fora de 2000 a 2099. */
export type ErroPeriodo = 'INCOMPLETO' | 'INTERVALO' | 'LIMITE' | 'FAIXA';

interface DataCivil {
  ano: number;
  mes: number;
  dia: number;
}

const REGEX_DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Lê 'yyyy-MM-dd' e confere se existe no calendário (ex.: 2026-02-30 não existe). */
function lerDataIso(texto: string): DataCivil | null {
  const casa = REGEX_DATA_ISO.exec(texto);
  if (casa === null) return null;
  const data: DataCivil = { ano: Number(casa[1]), mes: Number(casa[2]), dia: Number(casa[3]) };
  const dataDoCalendario = new Date(Date.UTC(data.ano, data.mes - 1, data.dia));
  const existe =
    dataDoCalendario.getUTCFullYear() === data.ano &&
    dataDoCalendario.getUTCMonth() === data.mes - 1 &&
    dataDoCalendario.getUTCDate() === data.dia;
  return existe ? data : null;
}

/** Chave numérica aaaammdd: compara datas sem fuso horário. */
function chaveData(data: DataCivil): number {
  return data.ano * 10000 + data.mes * 100 + data.dia;
}

/** Último dia do mês (mes de 1 a 12), por aritmética UTC. */
function diasDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/**
 * Último dia permitido para o período que começa em `inicio`: `inicio` + 12 meses (no mesmo dia, ou no último do mês
 * quando o mês de destino é menor) menos 1 dia. Mesma conta de `AddMonths(12).AddDays(-1)` do servidor.
 */
export function ultimoDiaDoPeriodo(inicio: DataCivil): DataCivil {
  const mesIndice = inicio.mes - 1 + MESES_PERIODO_MAXIMO;
  const ano = inicio.ano + Math.floor(mesIndice / 12);
  const mesZeroBase = mesIndice % 12;
  const dia = Math.min(inicio.dia, diasDoMes(ano, mesZeroBase + 1));
  // Dia zero ou negativo na aritmética UTC volta para o mês anterior: é o "- 1 dia".
  const anterior = new Date(Date.UTC(ano, mesZeroBase, dia - 1));
  return {
    ano: anterior.getUTCFullYear(),
    mes: anterior.getUTCMonth() + 1,
    dia: anterior.getUTCDate(),
  };
}

/**
 * Valida o período digitado (datas 'yyyy-MM-dd' ou vazias). Devolve o erro, ou null quando o período é válido. Vazio nas
 * duas datas é válido: significa "sem período", e quem decide o que vale é o servidor.
 */
export function validarPeriodo(de: string, ate: string): ErroPeriodo | null {
  const temDe = de !== '';
  const temAte = ate !== '';
  if (temDe !== temAte) return 'INCOMPLETO';
  if (!temDe) return null;

  const inicio = lerDataIso(de);
  const fim = lerDataIso(ate);
  if (inicio === null || fim === null) return 'FAIXA';
  const dentroDaFaixa = (data: DataCivil) => data.ano >= ANO_MINIMO_PERIODO && data.ano <= ANO_MAXIMO_PERIODO;
  if (!dentroDaFaixa(inicio) || !dentroDaFaixa(fim)) return 'FAIXA';

  if (chaveData(inicio) > chaveData(fim)) return 'INTERVALO';
  if (chaveData(fim) > chaveData(ultimoDiaDoPeriodo(inicio))) return 'LIMITE';
  return null;
}
