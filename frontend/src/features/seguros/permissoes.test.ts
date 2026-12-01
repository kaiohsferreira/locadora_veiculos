import { describe, expect, it } from 'vitest';
import type { CargoFuncionario } from '@/types/enums';
import { CARGOS_GERIR_APOLICES, CARGOS_VER_SEGUROS, podeGerirApolices } from './permissoes';

describe('permissões de seguros (Z7)', () => {
  it('ver seguros: ADMINISTRATIVO, GESTOR_FROTA e ADMINISTRADOR', () => {
    expect([...CARGOS_VER_SEGUROS].sort()).toEqual(['ADMINISTRADOR', 'ADMINISTRATIVO', 'GESTOR_FROTA']);
  });

  it('criar e alterar apólice: só GESTOR_FROTA e ADMINISTRADOR', () => {
    expect([...CARGOS_GERIR_APOLICES].sort()).toEqual(['ADMINISTRADOR', 'GESTOR_FROTA']);
    expect(podeGerirApolices('GESTOR_FROTA')).toBe(true);
    expect(podeGerirApolices('ADMINISTRADOR')).toBe(true);
  });

  it('ADMINISTRATIVO, ATENDENTE, VENDEDOR e FINANCEIRO não criam nem alteram apólice; sem cargo, nunca', () => {
    const SEM_PERMISSAO: readonly (CargoFuncionario | null)[] = ['ADMINISTRATIVO', 'ATENDENTE', 'VENDEDOR', 'FINANCEIRO', null];
    for (const cargo of SEM_PERMISSAO) {
      expect(podeGerirApolices(cargo), String(cargo)).toBe(false);
    }
  });
});
