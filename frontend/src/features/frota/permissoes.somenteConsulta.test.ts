import { describe, expect, it } from 'vitest';
import { podeCadastrarEditarVeiculo } from './permissoes';
import { podeTrocarStatusVeiculo } from './status/menuOperacional';

describe('permissões da frota com a equipe só para consulta (somenteConsulta)', () => {
  it('quem cadastra e edita continua podendo, quando não é só consulta', () => {
    expect(podeCadastrarEditarVeiculo('GESTOR_FROTA')).toBe(true);
    expect(podeCadastrarEditarVeiculo('ADMINISTRADOR', false)).toBe(true);
    expect(podeTrocarStatusVeiculo('GESTOR_FROTA')).toBe(true);
    expect(podeTrocarStatusVeiculo('ADMINISTRADOR', false)).toBe(true);
  });

  it('somenteConsulta barra cadastrar, editar e trocar status, mesmo para ADMINISTRADOR', () => {
    expect(podeCadastrarEditarVeiculo('ADMINISTRADOR', true)).toBe(false);
    expect(podeCadastrarEditarVeiculo('GESTOR_FROTA', true)).toBe(false);
    expect(podeTrocarStatusVeiculo('ADMINISTRADOR', true)).toBe(false);
    expect(podeTrocarStatusVeiculo('GESTOR_FROTA', true)).toBe(false);
  });

  it('sem cargo (cliente ou sessão sem cargo) continua sem permissão', () => {
    expect(podeCadastrarEditarVeiculo(null)).toBe(false);
    expect(podeTrocarStatusVeiculo(null, false)).toBe(false);
  });
});
