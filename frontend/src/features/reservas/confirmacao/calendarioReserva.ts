/**
 * Arquivo de calendário (iCalendar, RFC 5545) da reserva, montado no navegador: evento de dia inteiro da retirada até a
 * devolução. O sistema só tem datas (sem hora), então o DTEND é exclusivo: o dia seguinte à devolução.
 */

export interface DadosAgendaReserva {
  /** Código da reserva (AV-00042), usado no UID. */
  codigo: string;
  /** Título do evento (SUMMARY), já montado pela mensagem. */
  titulo: string;
  /** Local do evento (LOCATION), ou null quando não há dado. */
  local: string | null;
  /** Data de retirada no formato AAAA-MM-DD. */
  dataRetirada: string;
  /** Data de devolução no formato AAAA-MM-DD. */
  dataDevolucao: string;
  /** Momento da geração (DTSTAMP), em UTC. */
  agora: Date;
}

const FORMATO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const LIMITE_OCTETOS_LINHA = 75;
const QUEBRA = '\r\n';
const codificador = new TextEncoder();
const ATRASO_REVOGAR_URL_MS = 5000;

/**
 * AAAA-MM-DD em UTC. Date.UTC normaliza datas impossíveis (31/02 vira 03/03), então a data é lida de volta e
 * precisa ser igual ao que foi escrito; senão devolve null.
 */
function lerData(data: string): Date | null {
  const partes = FORMATO_DATA.exec(data);
  if (!partes) return null;
  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const base = new Date(Date.UTC(ano, mes - 1, dia));
  const igual = base.getUTCFullYear() === ano && base.getUTCMonth() === mes - 1 && base.getUTCDate() === dia;
  return igual ? base : null;
}

/** AAAAMMDD da data AAAA-MM-DD somada de `dias` dias (em UTC). Devolve null quando a data não é válida. */
function somarDias(data: string, dias: number): string | null {
  const base = lerData(data);
  if (!base) return null;
  base.setUTCDate(base.getUTCDate() + dias);
  return formatarDataIcs(base);
}

/** AAAAMMDD a partir de uma data em UTC. */
function formatarDataIcs(data: Date): string {
  const ano = String(data.getUTCFullYear()).padStart(4, '0');
  const mes = String(data.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(data.getUTCDate()).padStart(2, '0');
  return `${ano}${mes}${dia}`;
}

/** AAAAMMDDTHHMMSSZ (UTC), obrigatório no DTSTAMP. */
function formatarMomentoIcs(momento: Date): string {
  const hora = String(momento.getUTCHours()).padStart(2, '0');
  const minuto = String(momento.getUTCMinutes()).padStart(2, '0');
  const segundo = String(momento.getUTCSeconds()).padStart(2, '0');
  return `${formatarDataIcs(momento)}T${hora}${minuto}${segundo}Z`;
}

/**
 * Escapa um valor de texto (RFC 5545 §3.3.11): barra invertida, ponto e vírgula, vírgula e quebra de linha.
 * A barra é tratada primeiro, para não escapar duas vezes.
 */
export function escaparTextoIcs(valor: string): string {
  return valor
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/**
 * Quebra uma linha de conteúdo em trechos de até 75 octetos UTF-8 (RFC 5545 §3.1). Continuações começam com espaço e
 * nunca partem um caractere de vários octetos.
 */
export function dobrarLinhaIcs(linha: string): string {
  const trechos: string[] = [];
  let atual = '';
  let octetosAtuais = 0;
  let limite = LIMITE_OCTETOS_LINHA;
  for (const caractere of linha) {
    const octetos = codificador.encode(caractere).length;
    if (octetosAtuais + octetos > limite) {
      trechos.push(atual);
      atual = caractere;
      octetosAtuais = octetos;
      limite = LIMITE_OCTETOS_LINHA - 1;
    } else {
      atual += caractere;
      octetosAtuais += octetos;
    }
  }
  trechos.push(atual);
  return trechos.map((trecho, indice) => (indice === 0 ? trecho : ` ${trecho}`)).join(QUEBRA);
}

/**
 * Texto do arquivo .ics da reserva, com CRLF no fim de cada linha. Devolve null quando as datas não são AAAA-MM-DD
 * ou a devolução é anterior à retirada (o servidor já garante isso; a conferência aqui evita um arquivo errado).
 */
/**
 * As datas formam um período montável: AAAA-MM-DD reais e devolução não anterior à retirada. É a mesma regra que
 * montarCalendarioReserva usa, sem a data de geração, para a tela decidir se mostra o botão sem chamar Date na renderização.
 */
export function datasDaAgendaValidas(dataRetirada: string, dataDevolucao: string): boolean {
  const inicio = somarDias(dataRetirada, 0);
  const ultimoDia = somarDias(dataDevolucao, 0);
  const fimExclusivo = somarDias(dataDevolucao, 1);
  return inicio !== null && ultimoDia !== null && fimExclusivo !== null && inicio <= ultimoDia;
}

export function montarCalendarioReserva(dados: DadosAgendaReserva): string | null {
  if (!datasDaAgendaValidas(dados.dataRetirada, dados.dataDevolucao)) return null;
  const inicio = somarDias(dados.dataRetirada, 0) ?? '';
  const fimExclusivo = somarDias(dados.dataDevolucao, 1) ?? '';

  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AutoVia//Reservas//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:reserva-${escaparTextoIcs(dados.codigo)}@autovia`,
    `DTSTAMP:${formatarMomentoIcs(dados.agora)}`,
    `DTSTART;VALUE=DATE:${inicio}`,
    `DTEND;VALUE=DATE:${fimExclusivo}`,
    `SUMMARY:${escaparTextoIcs(dados.titulo)}`,
  ];
  if (dados.local) linhas.push(`LOCATION:${escaparTextoIcs(dados.local)}`);
  linhas.push('END:VEVENT', 'END:VCALENDAR');

  return linhas.map(dobrarLinhaIcs).join(QUEBRA) + QUEBRA;
}

/**
 * Local do evento: nome da locadora e cidade - UF, só com o que existe. Sem nenhum dos dois, devolve null.
 */
export function montarLocalAgenda(nomeLocadora: string, cidadeUf: string): string | null {
  const partes = [nomeLocadora.trim(), cidadeUf.trim()].filter(Boolean);
  return partes.length > 0 ? partes.join(' - ') : null;
}

/** Entrega o arquivo ao navegador como download. Só roda em evento de clique, no navegador. */
export function baixarArquivoCalendario(conteudo: string, nomeArquivo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Atraso de alguns segundos: revogar logo pode cancelar o download em alguns navegadores.
  window.setTimeout(() => URL.revokeObjectURL(url), ATRASO_REVOGAR_URL_MS);
}
