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

/**
 * Classes da aba (`.tb` do protótipo): 48 px de altura, texto de 16 px peso 600; a aba ativa tem sublinhado preto de 3 px.
 * O sublinhado das duas situações ocupa a mesma altura, para a linha não pular ao trocar de aba.
 */
function classesAba(ativa: boolean): string {
  return `-mb-px inline-flex min-h-12 items-center border-b-[3px] text-corpo font-semibold transition-colors motion-reduce:transition-none ${
    ativa ? 'border-preto text-preto' : 'border-transparent text-texto-secundario hover:text-preto'
  }`;
}

/**
 * Abas das telas da plataforma (`.tb` do protótipo). Usa o `NavLink`: a aba ativa leva `aria-current="page"`. A troca de aba é
 * uma navegação entre caminhos irmãos; o foco segue no link da aba.
 */
export function AbasPlataforma({ rotuloGrupo, abas, aoEscolher }: AbasPlataformaProps) {
  return (
    <nav aria-label={rotuloGrupo} className="border-b border-linha">
      <ul className="flex flex-wrap gap-x-7">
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
