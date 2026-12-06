import { Outlet } from 'react-router-dom';
import { AcessoNegado } from './AcessoNegado';
import { useAutenticacao } from './autenticacao/useAutenticacao';
import { usePermissoes } from './autenticacao/usePermissoes';

/**
 * Protege as rotas filhas que são só das locadoras: a equipe da plataforma (`ehEquipeSuporte`) vê o mesmo "Acesso não
 * permitido" da `RotaPlataforma`; os demais passam. Com VITE_IGNORAR_AUTENTICACAO=true (só no npm run dev) libera tudo,
 * como as outras guardas. O servidor é a autoridade (a equipe recebe 403 na gravação).
 */
export function RotaSomenteLocadora() {
  const { autenticacaoIgnorada } = useAutenticacao();
  const { ehEquipeSuporte } = usePermissoes();
  if (autenticacaoIgnorada) return <Outlet />;
  if (ehEquipeSuporte) return <AcessoNegado />;
  return <Outlet />;
}
