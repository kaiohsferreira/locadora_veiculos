import { NavLink } from 'react-router-dom';
import { ehCliqueSimples } from '@/features/plataforma/compartilhado/cliqueSimples';

/** Uma aba: o caminho que ela abre e o rótulo. */
export interface AbaPlataforma {
  para: string;
  rotulo: string;
}

export interface AbasPlataformaProps {
  /** Nome do grupo de abas para leitores de tela (aria-label da navegação). */
  rotuloGrupo: string;
  abas: readonly AbaPlataforma[];
  /**
   * Chamado no clique simples de uma aba que não é a atual, com o link. O layout guarda o link para a página nova
   * receber o foco nele.
   */
  aoEscolher?: (link: HTMLAnchorElement) => void;
}

/** Classes da aba conforme ela está ativa (mesmo visual das abas de Usuários). */
function classesAba(ativa: boolean): string {
  return `-mb-px inline-flex border-b-2 px-1 pb-3 text-corpo-denso transition-colors ${
    ativa ? 'border-orange font-semibold text-navy' : 'border-transparent text-texto-suave hover:text-navy'
  }`;
}

/**
 * Abas das telas de compras. Generaliza `usuarios/componentes/AbasUsuarios` (que continua como está nesta fatia), com o mesmo
 * `NavLink`: a aba ativa leva `aria-current="page"`. A troca de aba é uma navegação entre caminhos irmãos; o foco segue no link
 * da aba.
 */
export function AbasPlataforma({ rotuloGrupo, abas, aoEscolher }: AbasPlataformaProps) {
  return (
    <nav aria-label={rotuloGrupo} className="border-b border-borda">
      <ul className="flex flex-wrap gap-6">
        {abas.map((aba) => (
          <li key={aba.para}>
            <NavLink
              to={aba.para}
              className={({ isActive }) => classesAba(isActive)}
              onClick={(evento) => {
                const link = evento.currentTarget;
                if (!ehCliqueSimples(evento) || link.getAttribute('aria-current') === 'page') return;
                link.focus();
                aoEscolher?.(link);
              }}
            >
              {aba.rotulo}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
