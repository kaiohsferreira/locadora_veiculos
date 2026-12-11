import {
  MENSAGEM_PLATAFORMA_ABA_CLIENTES,
  MENSAGEM_PLATAFORMA_ABA_FUNCIONARIOS,
  MENSAGEM_PLATAFORMA_ABAS_GRUPO,
} from '@/lib/mensagens';
import { AbasPlataforma, type AbaPlataforma } from '@/features/plataforma/compartilhado/AbasPlataforma';
import { CAMINHOS } from '@/routes/caminhos';

const ABAS: readonly AbaPlataforma[] = [
  { para: CAMINHOS.plataformaUsuariosFuncionarios, rotulo: MENSAGEM_PLATAFORMA_ABA_FUNCIONARIOS },
  { para: CAMINHOS.plataformaUsuariosClientes, rotulo: MENSAGEM_PLATAFORMA_ABA_CLIENTES },
];

/**
 * Abas Funcionários e Clientes (`.tb` do protótipo), com a mesma aparência das abas de compras. O NavLink marca a aba
 * atual com aria-current="page".
 */
export function AbasUsuarios() {
  return <AbasPlataforma rotuloGrupo={MENSAGEM_PLATAFORMA_ABAS_GRUPO} abas={ABAS} />;
}
