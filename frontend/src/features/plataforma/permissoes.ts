import { cargoPermitido } from '@/routes/autenticacao/usePermissoes';
import type { CargoFuncionario } from '@/types/enums';

/** Cargos que abrem a área da plataforma (junto com ser a empresa operadora). Espelha a política do servidor. */
export const CARGOS_PLATAFORMA: readonly CargoFuncionario[] = ['ADMINISTRADOR'];

/**
 * Quem vê a área da plataforma: funcionário da empresa operadora com um dos cargos acima. Só esconde ou libera a tela;
 * a autoridade é o servidor (política Operadora).
 */
export function podeVerPlataforma(ehOperadora: boolean, cargo: CargoFuncionario | null): boolean {
  return ehOperadora && cargoPermitido(cargo, CARGOS_PLATAFORMA);
}
