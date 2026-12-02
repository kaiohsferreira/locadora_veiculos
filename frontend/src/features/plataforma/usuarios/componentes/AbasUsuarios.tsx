import { NavLink } from 'react-router-dom';
import {
  MENSAGEM_PLATAFORMA_ABA_CLIENTES,
  MENSAGEM_PLATAFORMA_ABA_FUNCIONARIOS,
  MENSAGEM_PLATAFORMA_ABAS_GRUPO,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';

const ABAS = [
  { para: CAMINHOS.plataformaUsuariosFuncionarios, rotulo: MENSAGEM_PLATAFORMA_ABA_FUNCIONARIOS },
  { para: CAMINHOS.plataformaUsuariosClientes, rotulo: MENSAGEM_PLATAFORMA_ABA_CLIENTES },
] as const;

/** Links de aba entre Funcionários e Clientes. O NavLink marca a aba atual com aria-current="page". */
export function AbasUsuarios() {
  return (
    <nav aria-label={MENSAGEM_PLATAFORMA_ABAS_GRUPO} className="border-b border-borda">
      <ul className="flex flex-wrap gap-6">
        {ABAS.map((aba) => (
          <li key={aba.para}>
            <NavLink
              to={aba.para}
              className={({ isActive }) =>
                `-mb-px inline-flex border-b-2 px-1 pb-3 text-corpo-denso transition-colors ${
                  isActive ? 'border-orange font-semibold text-navy' : 'border-transparent text-texto-suave hover:text-navy'
                }`
              }
            >
              {aba.rotulo}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
