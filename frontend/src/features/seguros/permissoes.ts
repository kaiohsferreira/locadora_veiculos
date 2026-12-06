/**
 * Quem vê e quem opera os seguros (decisão Z7 do Kaio em 30/11/2026). Ver apólices, sinistros e o detalhe do sinistro:
 * ADMINISTRATIVO, GESTOR_FROTA e ADMINISTRADOR. Criar e alterar apólice: só GESTOR_FROTA e ADMINISTRADOR. A rota, o item
 * do menu e os botões usam estas listas; o servidor confere de novo (403 para os demais cargos).
 */
import type { CargoFuncionario } from '@/types/enums';
import { cargoPermitido } from '@/routes/autenticacao/usePermissoes';

export const CARGOS_VER_SEGUROS: readonly CargoFuncionario[] = ['ADMINISTRATIVO', 'GESTOR_FROTA', 'ADMINISTRADOR'];

export const CARGOS_GERIR_APOLICES: readonly CargoFuncionario[] = ['GESTOR_FROTA', 'ADMINISTRADOR'];

/**
 * Só GESTOR_FROTA e ADMINISTRADOR veem os botões de criar e alterar apólice. Sem cargo, nunca. Só afeta a tela.
 * Com `somenteConsulta` (equipe da plataforma), nenhum botão de gravação aparece, sem mudar quem entra no cargo.
 */
export function podeGerirApolices(cargo: CargoFuncionario | null, somenteConsulta = false): boolean {
  if (somenteConsulta) return false;
  return cargoPermitido(cargo, CARGOS_GERIR_APOLICES);
}
