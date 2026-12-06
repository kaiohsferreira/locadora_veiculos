/**
 * Quem cadastra e altera veículo (decisão Z8 do Kaio em 30/11/2026): só GESTOR_FROTA e ADMINISTRADOR. A fonte única é
 * `CARGOS_TROCA_STATUS_VEICULO` (em status/menuOperacional.ts): as duas ações usam a mesma política no servidor, então a
 * lista existe uma vez só. Esta lista vale para a rota de novo veículo, o botão "Novo veículo" e o lápis (edição). A rota
 * de edição (com id) abre para todos: quem não edita vê o mesmo cadastro em modo leitura (lote 4). O servidor confere de
 * novo (403 para os demais cargos nas escritas). Ver a frota continua aberto a todos.
 */
import type { CargoFuncionario } from '@/types/enums';
import { cargoPermitido } from '@/routes/autenticacao/usePermissoes';
import { CARGOS_TROCA_STATUS_VEICULO } from '@/features/frota/status/menuOperacional';

export const CARGOS_CADASTRAR_E_EDITAR_VEICULO: readonly CargoFuncionario[] = CARGOS_TROCA_STATUS_VEICULO;

/**
 * Só GESTOR_FROTA e ADMINISTRADOR cadastram e alteram veículo. Sem cargo, nunca. Só afeta a tela.
 * `somenteConsulta` é a equipe da plataforma (consulta, sem gravação): nunca cadastra nem edita. Sem o parâmetro, vale a
 * regra de cargo de antes.
 */
export function podeCadastrarEditarVeiculo(cargo: CargoFuncionario | null, somenteConsulta = false): boolean {
  if (somenteConsulta) return false;
  return cargoPermitido(cargo, CARGOS_CADASTRAR_E_EDITAR_VEICULO);
}
