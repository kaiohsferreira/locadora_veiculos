import { describe, expect, it } from 'vitest';
import type { CargoFuncionario } from '@/types/enums';
import { podeGerirApolices } from './permissoes';

const CARGOS: readonly (CargoFuncionario | null)[] = ['ADMINISTRATIVO', 'GESTOR_FROTA', 'ADMINISTRADOR', 'ATENDENTE', null];

describe('podeGerirApolices com somente consulta (equipe da plataforma)', () => {
  it('a equipe não gera nenhum botão de gravação, mesmo com o cargo de gestor', () => {
    expect(podeGerirApolices('GESTOR_FROTA', true)).toBe(false);
    expect(podeGerirApolices('ADMINISTRADOR', true)).toBe(false);
  });

  it('sem o parâmetro (ou com false), a regra de cargo é a de sempre', () => {
    for (const cargo of CARGOS) {
      expect(podeGerirApolices(cargo), String(cargo)).toBe(podeGerirApolices(cargo, false));
    }
    expect(podeGerirApolices('GESTOR_FROTA', false)).toBe(true);
    expect(podeGerirApolices('ADMINISTRATIVO', false)).toBe(false);
  });
});
