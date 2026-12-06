import { Outlet } from 'react-router-dom';
import { podeVerPlataforma } from '@/features/plataforma/permissoes';
import { AcessoNegado } from './AcessoNegado';
import { useAutenticacao } from './autenticacao/useAutenticacao';
import { usePermissoes } from './autenticacao/usePermissoes';

/**
 * Protege as rotas filhas da área da plataforma: só a equipe de suporte (operadora e tipo AUTOVIA) com cargo
 * ADMINISTRADOR. Sem isso, mostra "Acesso não permitido". Não muda o comportamento de `RotaPorCargo`. Com
 * VITE_IGNORAR_AUTENTICACAO=true (só no npm run dev) libera tudo, como as outras guardas. O servidor (política
 * Operadora) é a autoridade.
 */
export function RotaPlataforma() {
  const { autenticacaoIgnorada } = useAutenticacao();
  const { cargo, ehEquipeSuporte } = usePermissoes();
  if (autenticacaoIgnorada) return <Outlet />;
  if (!podeVerPlataforma(ehEquipeSuporte, cargo)) return <AcessoNegado />;
  return <Outlet />;
}
