import { describe, expect, it } from 'vitest';
import { ehReservaAtiva, iniciaisDoNome, lerCodigoDoEstado } from './regrasConfirmacao';

describe('lerCodigoDoEstado', () => {
  it('lê o código no formato AV-n do estado da navegação', () => {
    expect(lerCodigoDoEstado({ codigo: 'AV-00042' })).toBe('AV-00042');
  });

  it.each([
    ['sem estado', undefined],
    ['estado nulo', null],
    ['texto', 'AV-00042'],
    ['sem a chave', { outra: 'AV-00042' }],
    ['código numérico', { codigo: 42 }],
    ['fora do formato', { codigo: '<script>' }],
    ['código vazio', { codigo: '' }],
  ])('devolve nulo quando %s', (_, estado) => {
    expect(lerCodigoDoEstado(estado)).toBeNull();
  });
});

describe('ehReservaAtiva', () => {
  it('considera ativas ATIVA e CONFIRMADA, e não as canceladas nem as concluídas', () => {
    expect(ehReservaAtiva('ATIVA')).toBe(true);
    expect(ehReservaAtiva('CONFIRMADA')).toBe(true);
    expect(ehReservaAtiva('CANCELADA')).toBe(false);
    expect(ehReservaAtiva('CONCLUIDA')).toBe(false);
  });
});

describe('iniciaisDoNome', () => {
  it.each([
    ['João Pereira', 'JP'],
    ['Maria', 'M'],
    ['  ana  maria   silva ', 'AS'],
    ['', ''],
    ['   ', ''],
  ])('"%s" vira "%s"', (nome, iniciais) => {
    expect(iniciaisDoNome(nome)).toBe(iniciais);
  });
});
