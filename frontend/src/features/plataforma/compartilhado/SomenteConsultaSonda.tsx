import { useContext, useEffect } from 'react';
import { useLocation, UNSAFE_NavigationContext, type Navigator as NavegadorDoRoteador } from 'react-router-dom';

/**
 * Sonda da passada de cliques. `enderecos` guarda o endereço completo (pathname + search) a cada mudança (E5). `navegador`
 * recebe o navegador do roteador, para pôr espiões em push, replace e go (E10), que pegam a navegação mesmo sem desenhar.
 */
export interface SondaDoClique {
  enderecos: string[];
  navegadores: NavegadorDoRoteador[];
}

/**
 * Sonda local da passada de cliques (E5 e E10). Guarda pathname + search a cada mudança, e o navegador do roteador lido do
 * contexto (UNSAFE_NavigationContext). A `SondaRota` de @/test só guarda o pathname e não muda.
 */
export function SondaEndereco({ sonda }: { sonda: SondaDoClique }): null {
  const local = useLocation();
  const { navigator: navegador } = useContext(UNSAFE_NavigationContext);
  const endereco = `${local.pathname}${local.search}`;
  useEffect(() => {
    sonda.enderecos.push(endereco);
  }, [endereco, sonda]);
  useEffect(() => {
    sonda.navegadores.push(navegador);
  }, [navegador, sonda]);
  return null;
}
