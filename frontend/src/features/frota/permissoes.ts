/**
 * Quem cadastra e altera veículo (decisão Z8 do Kaio em 30/11/2026): só GESTOR_FROTA e ADMINISTRADOR. A fonte única é
 * `CARGOS_TROCA_STATUS_VEICULO` (em status/menuOperacional.ts): as duas ações usam a mesma política no servidor, então a
 * lista existe uma vez só. A rota de novo veículo e a de edição, o botão "Novo veículo" e as entradas de edição usam esta
 * lista; o servidor confere de novo (403 para os demais cargos). Ver a frota continua aberto a todos.
 */
import type { CargoFuncionario } from '@/types/enums';
import { cargoPermitido } from '@/routes/autenticacao/usePermissoes';
import { CARGOS_TROCA_STATUS_VEICULO } from '@/features/frota/status/menuOperacional';

export const CARGOS_CADASTRAR_E_EDITAR_VEICULO: readonly CargoFuncionario[] = CARGOS_TROCA_STATUS_VEICULO;

/** Só GESTOR_FROTA e ADMINISTRADOR cadastram e alteram veículo. Sem cargo, nunca. Só afeta a tela. */
export function podeCadastrarEditarVeiculo(cargo: CargoFuncionario | null): boolean {
  return cargoPermitido(cargo, CARGOS_CADASTRAR_E_EDITAR_VEICULO);
}
