import { describe, expect, it } from 'vitest';
import {
  datasDaAgendaValidas,
  dobrarLinhaIcs,
  escaparTextoIcs,
  montarCalendarioReserva,
  montarLocalAgenda,
  type DadosAgendaReserva,
} from './calendarioReserva';

const AGORA = new Date(Date.UTC(2026, 10, 16, 14, 22, 10));

const DADOS: DadosAgendaReserva = {
  codigo: 'AV-00042',
  titulo: 'AutoVia: retirada do Jeep Renegade (reserva AV-00042)',
  local: 'Locadora Paulista - São Paulo - SP',
  dataRetirada: '2026-11-14',
  dataDevolucao: '2026-11-18',
  agora: AGORA,
};

/** Linhas do arquivo já desdobradas (RFC 5545): continuações começam com espaço e são unidas à linha anterior. */
function linhasDesdobradas(texto: string): string[] {
  return texto.replace(/\r\n /g, '').split('\r\n').filter((linha) => linha !== '');
}

function valorDa(texto: string, propriedade: string): string | undefined {
  return linhasDesdobradas(texto).find((linha) => linha.startsWith(`${propriedade}:`) || linha.startsWith(`${propriedade};`));
}

describe('montarCalendarioReserva', () => {
  it('monta evento de dia inteiro, com DTEND exclusivo (dia seguinte à devolução), DTSTAMP em UTC e CRLF em cada linha', () => {
    const texto = montarCalendarioReserva(DADOS);
    expect(texto).not.toBeNull();
    if (!texto) return;
    expect(texto.endsWith('\r\n')).toBe(true);
    expect(texto.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    expect(linhasDesdobradas(texto)).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AutoVia//Reservas//PT-BR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:reserva-AV-00042@autovia',
      'DTSTAMP:20261116T142210Z',
      'DTSTART;VALUE=DATE:20261114',
      'DTEND;VALUE=DATE:20261119',
      'SUMMARY:AutoVia: retirada do Jeep Renegade (reserva AV-00042)',
      'LOCATION:Locadora Paulista - São Paulo - SP',
      'END:VEVENT',
      'END:VCALENDAR',
    ]);
  });

  it('vira o mês e o ano no DTEND: devolução em 31/12 termina em 01/01 do ano seguinte', () => {
    const texto = montarCalendarioReserva({ ...DADOS, dataRetirada: '2026-12-28', dataDevolucao: '2026-12-31' });
    expect(valorDa(texto ?? '', 'DTSTART')).toBe('DTSTART;VALUE=DATE:20261228');
    expect(valorDa(texto ?? '', 'DTEND')).toBe('DTEND;VALUE=DATE:20270101');
  });

  it('aceita retirada e devolução no mesmo dia (evento de um dia) e recusa devolução anterior à retirada', () => {
    expect(valorDa(montarCalendarioReserva({ ...DADOS, dataDevolucao: '2026-11-14' }) ?? '', 'DTEND')).toBe('DTEND;VALUE=DATE:20261115');
    expect(montarCalendarioReserva({ ...DADOS, dataRetirada: '2026-11-18', dataDevolucao: '2026-11-14' })).toBeNull();
  });

  it.each([
    ['2026-02-31', '2026-11-18'],
    ['2026-11-14', '2026-02-31'],
    ['2026-13-01', '2026-11-18'],
    ['2026-02-29', '2026-11-18'],
  ])('recusa data impossível (retirada %s, devolução %s), sem normalizar para outro dia', (retirada, devolucao) => {
    expect(montarCalendarioReserva({ ...DADOS, dataRetirada: retirada, dataDevolucao: devolucao })).toBeNull();
  });

  it('aceita 29/02 em ano bissexto', () => {
    expect(valorDa(montarCalendarioReserva({ ...DADOS, dataRetirada: '2028-02-29', dataDevolucao: '2028-02-29' }) ?? '', 'DTEND'))
      .toBe('DTEND;VALUE=DATE:20280301');
  });

  it('recusa datas que não estão no formato AAAA-MM-DD', () => {
    expect(montarCalendarioReserva({ ...DADOS, dataRetirada: '14/11/2026' })).toBeNull();
    expect(montarCalendarioReserva({ ...DADOS, dataDevolucao: '2026-11-18T10:00' })).toBeNull();
  });

  it('não grava LOCATION quando não há local', () => {
    const texto = montarCalendarioReserva({ ...DADOS, local: null }) ?? '';
    expect(texto).not.toContain('LOCATION');
    expect(valorDa(texto, 'SUMMARY')).toBeDefined();
  });

  it('escapa vírgula, ponto e vírgula, barra e quebra de linha no título e no local', () => {
    const texto = montarCalendarioReserva({
      ...DADOS,
      titulo: 'Retirada, Jeep; SUV \\ teste',
      local: 'Balcão 14\nSaguão',
    }) ?? '';
    expect(valorDa(texto, 'SUMMARY')).toBe('SUMMARY:Retirada\\, Jeep\\; SUV \\\\ teste');
    expect(valorDa(texto, 'LOCATION')).toBe('LOCATION:Balcão 14\\nSaguão');
  });

  it('dobra linhas longas em trechos de até 75 octetos, sem quebrar caractere acentuado, e desdobra de volta ao original', () => {
    const titulo = 'ção'.repeat(40);
    const texto = montarCalendarioReserva({ ...DADOS, titulo }) ?? '';
    const brutas = texto.split('\r\n').filter(Boolean);
    for (const linha of brutas) {
      expect(new TextEncoder().encode(linha).length).toBeLessThanOrEqual(75);
    }
    const continuacoes = brutas.filter((linha) => linha.startsWith(' '));
    expect(continuacoes.length).toBeGreaterThan(0);
    expect(valorDa(texto, 'SUMMARY')).toBe(`SUMMARY:${titulo}`);
  });
});

describe('datasDaAgendaValidas', () => {
  it('aceita período real, inclusive no mesmo dia, e recusa data impossível ou devolução anterior', () => {
    expect(datasDaAgendaValidas('2026-11-14', '2026-11-18')).toBe(true);
    expect(datasDaAgendaValidas('2026-11-14', '2026-11-14')).toBe(true);
    expect(datasDaAgendaValidas('2026-02-31', '2026-11-18')).toBe(false);
    expect(datasDaAgendaValidas('2026-11-18', '2026-11-14')).toBe(false);
  });
});

describe('escaparTextoIcs', () => {
  it('escapa a barra antes dos demais caracteres, para não escapar duas vezes', () => {
    expect(escaparTextoIcs('a\\b;c,d')).toBe('a\\\\b\\;c\\,d');
  });
});

describe('dobrarLinhaIcs', () => {
  it('não mexe em linha que cabe em 75 octetos', () => {
    expect(dobrarLinhaIcs('SUMMARY:curta')).toBe('SUMMARY:curta');
  });
});

describe('montarLocalAgenda', () => {
  it('junta locadora e cidade/UF quando existem os dois', () => {
    expect(montarLocalAgenda('Locadora Paulista', 'São Paulo - SP')).toBe('Locadora Paulista - São Paulo - SP');
  });

  it('usa só o que existe e devolve nulo quando nada existe', () => {
    expect(montarLocalAgenda('Locadora Paulista', '')).toBe('Locadora Paulista');
    expect(montarLocalAgenda('  ', 'São Paulo - SP')).toBe('São Paulo - SP');
    expect(montarLocalAgenda(' ', ' ')).toBeNull();
  });
});
