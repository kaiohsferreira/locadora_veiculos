import { MENSAGEM_AUTENTICACAO_IGNORADA } from '@/lib/mensagens';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { Icone } from './ui/Icone';

/** Faixa de alerta exibida enquanto o desvio de autenticação de desenvolvimento estiver ativo. */
export function AvisoModoDesenvolvimento() {
  const { autenticacaoIgnorada } = useAutenticacao();
  if (!autenticacaoIgnorada) return null;

  return (
    <div className="flex items-center justify-center gap-2 bg-cinza-medio px-4 py-1 text-center text-corpo-denso font-medium text-preto">
      <Icone nome="construction" tamanho={16} />
      {MENSAGEM_AUTENTICACAO_IGNORADA}
    </div>
  );
}
