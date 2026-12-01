import { describe, expect, it } from 'vitest';
import type { CargoFuncionario } from '@/types/enums';
import { CARGOS_CADASTRAR_E_EDITAR_VEICULO, podeCadastrarEditarVeiculo } from './permissoes';
import { CARGOS_TROCA_STATUS_VEICULO } from './status/menuOperacional';

describe('permissões de cadastro e edição de veículo (Z8)', () => {
  it('só GESTOR_FROTA e ADMINISTRADOR cadastram e alteram veículo', () => {
    expect([...CARGOS_CADASTRAR_E_EDITAR_VEICULO].sort()).toEqual(['ADMINISTRADOR', 'GESTOR_FROTA']);
    expect(podeCadastrarEditarVeiculo('GESTOR_FROTA')).toBe(true);
    expect(podeCadastrarEditarVeiculo('ADMINISTRADOR')).toBe(true);
  });

  it('os demais cargos e a sessão sem cargo não cadastram nem alteram', () => {
    const SEM_PERMISSAO: readonly (CargoFuncionario | null)[] = ['ATENDENTE', 'VENDEDOR', 'FINANCEIRO', 'ADMINISTRATIVO', null];
    for (const cargo of SEM_PERMISSAO) {
      expect(podeCadastrarEditarVeiculo(cargo), String(cargo)).toBe(false);
    }
  });

  it('é a mesma lista da troca de status (a política do servidor é a mesma)', () => {
    expect(CARGOS_CADASTRAR_E_EDITAR_VEICULO).toBe(CARGOS_TROCA_STATUS_VEICULO);
  });
});
