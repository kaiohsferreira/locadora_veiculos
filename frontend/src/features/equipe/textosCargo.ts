/**
 * Ícone de cada cargo (o mesmo do desenho 41) e o texto fixo do que cada cargo pode fazer.
 *
 * O texto fica em `@/lib/mensagensEquipe` (MENSAGEM_EQUIPE_RESPONSABILIDADES_CARGO), escrito a partir das permissões
 * reais do front, com as fontes citadas lá. Aqui só há a reexportação e o ícone.
 */
import type { CargoFuncionario } from '@/types/enums';
import { MENSAGEM_EQUIPE_RESPONSABILIDADES_CARGO } from '@/lib/mensagensEquipe';

export const RESPONSABILIDADES_CARGO = MENSAGEM_EQUIPE_RESPONSABILIDADES_CARGO;

/** Ícone Material Symbols de cada cargo (o mesmo do desenho 41). */
export const ICONE_CARGO: Readonly<Record<CargoFuncionario, string>> = {
  ATENDENTE: 'support_agent',
  VENDEDOR: 'sell',
  GESTOR_FROTA: 'local_shipping',
  FINANCEIRO: 'account_balance_wallet',
  ADMINISTRATIVO: 'corporate_fare',
  ADMINISTRADOR: 'shield_person',
};
