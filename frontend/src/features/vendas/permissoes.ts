/**
 * Quem vê e quem opera a gestão de vendas (tela 17, decisão M1 do Kaio em 30/11/2026). Ver a lista, o resumo e o detalhe:
 * VENDEDOR, ADMINISTRADOR e FINANCEIRO. Efetivar a venda e mudar o estágio da documentação: só VENDEDOR e ADMINISTRADOR.
 * A rota, o item do menu e os botões usam estas listas; o servidor confere de novo (403 para os demais cargos).
 */
import type { CargoFuncionario } from '@/types/enums';
import { cargoPermitido } from '@/routes/autenticacao/usePermissoes';

export const CARGOS_VER_VENDAS: readonly CargoFuncionario[] = ['VENDEDOR', 'ADMINISTRADOR', 'FINANCEIRO'];

export const CARGOS_OPERAR_VENDAS: readonly CargoFuncionario[] = ['VENDEDOR', 'ADMINISTRADOR'];

/**
 * Só VENDEDOR e ADMINISTRADOR operam. Sem cargo (cliente ou sessão vazia), nunca. A equipe da plataforma (`somenteConsulta`)
 * só lê, qualquer que seja o cargo. Só afeta a tela: o servidor confere de novo.
 */
export function podeOperarVendas(cargo: CargoFuncionario | null, somenteConsulta = false): boolean {
  return !somenteConsulta && cargoPermitido(cargo, CARGOS_OPERAR_VENDAS);
}
