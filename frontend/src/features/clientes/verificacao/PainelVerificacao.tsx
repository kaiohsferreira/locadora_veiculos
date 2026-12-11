import type { ReactNode } from 'react';
import { Icone } from '@/components/ui';
import { MENSAGEM_VERIFICACAO_PAINEL_FECHAR, MENSAGEM_VERIFICACAO_PAINEL_TITULO } from '@/lib/mensagens';

export interface PainelVerificacaoProps {
  /** Nome do cliente aberto (abaixo do título). Sem cliente, o painel mostra só o título. */
  nomeCliente: string | null;
  aoFechar: () => void;
  children: ReactNode;
}

/**
 * Moldura do painel lateral da tela 18 (protótipo, cartão "Auditoria cadastral"): título, nome do cliente, botão de fechar e
 * o conteúdo. Fica fixo ao lado da tabela no desktop. Cartão de borda, sem sombra.
 */
export function PainelVerificacao({ nomeCliente, aoFechar, children }: PainelVerificacaoProps) {
  return (
    <aside
      aria-label={MENSAGEM_VERIFICACAO_PAINEL_TITULO}
      className="flex flex-col gap-5 rounded-painel border border-linha bg-branco p-6 xl:sticky xl:top-20"
    >
      <header className="flex items-start justify-between gap-3 border-b border-linha-clara pb-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-titulo-secao text-preto">{MENSAGEM_VERIFICACAO_PAINEL_TITULO}</h2>
          {nomeCliente !== null && <p className="break-words text-corpo-denso text-texto-secundario">{nomeCliente}</p>}
        </div>
        <button
          type="button"
          onClick={aoFechar}
          aria-label={MENSAGEM_VERIFICACAO_PAINEL_FECHAR}
          title={MENSAGEM_VERIFICACAO_PAINEL_FECHAR}
          className="shrink-0 rounded-controle p-1 text-texto-secundario hover:bg-cinza-medio hover:text-preto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento"
        >
          <Icone nome="close" tamanho={20} />
        </button>
      </header>
      {children}
    </aside>
  );
}
