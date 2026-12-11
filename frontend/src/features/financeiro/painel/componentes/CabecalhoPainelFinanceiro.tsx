import type { ReactNode } from 'react';
import { CabecalhoPaginaBackOffice } from '@/components/backoffice';
import { Esqueleto } from '@/components/ui';
import { MENSAGEM_FINANCEIRO_SUBTITULO, MENSAGEM_FINANCEIRO_TITULO, mensagemFinanceiroPeriodo } from '@/lib/mensagens';

export interface CabecalhoPainelFinanceiroProps {
  /** Datas do período já formatadas pelo servidor (de e até). Ausentes enquanto carrega. */
  periodo?: { deStr: string; ateStr: string };
  /** Mostra o esqueleto da linha de período enquanto os indicadores não chegaram. */
  carregandoPeriodo: boolean;
  /** Filtro da equipe da plataforma (locadora), ao lado do período. Ausente para os demais. */
  filtroLocadora?: ReactNode;
  /** Link "Custos e resultado" (protótipo). Ausente para quem não tem acesso à tela de custos. */
  linkCustos?: ReactNode;
}

/**
 * Cabeçalho da tela de contas a receber (protótipo BoFinanceiro): título em `h1`, subtítulo e, à direita, o período e o
 * link para custos e resultado. O filtro de locadora da equipe da plataforma fica antes do período. O cabeçalho é a peça
 * comum do back office; a linha de período usa a mesma largura de texto do protótipo.
 */
export function CabecalhoPainelFinanceiro({ periodo, carregandoPeriodo, filtroLocadora, linkCustos }: CabecalhoPainelFinanceiroProps) {
  const temPeriodo = periodo !== undefined || carregandoPeriodo;
  return (
    <CabecalhoPaginaBackOffice
      titulo={MENSAGEM_FINANCEIRO_TITULO}
      descricao={MENSAGEM_FINANCEIRO_SUBTITULO}
      acoes={
        <>
          {filtroLocadora !== undefined && <div className="w-full sm:w-64">{filtroLocadora}</div>}
          {temPeriodo && (
            periodo !== undefined ? (
              <p className="text-corpo-denso text-texto-secundario">
                {mensagemFinanceiroPeriodo(periodo.deStr, periodo.ateStr)}
              </p>
            ) : (
              <Esqueleto className="h-4 w-40" />
            )
          )}
          {linkCustos}
        </>
      }
    />
  );
}
