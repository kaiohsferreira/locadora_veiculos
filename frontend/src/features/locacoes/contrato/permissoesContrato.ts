/**
 * Quem emite e assina o contrato de locação (tela 08, decisão D6): só ATENDENTE e ADMINISTRADOR. A rota da tela 08 e os
 * botões que levam a ela (painel de reservas, tela 15) usam esta mesma lista; o servidor confere de novo.
 */
import type { CargoFuncionario } from '@/types/enums';
import { cargoPermitido } from '@/routes/autenticacao/usePermissoes';

export const CARGOS_CONTRATO_LOCACAO: readonly CargoFuncionario[] = ['ATENDENTE', 'ADMINISTRADOR'];

/** Só ATENDENTE e ADMINISTRADOR emitem o contrato. Sem cargo, nunca. Só afeta a tela. */
export function podeEmitirContratoLocacao(cargo: CargoFuncionario | null): boolean {
  return cargoPermitido(cargo, CARGOS_CONTRATO_LOCACAO);
}
