import type { ReactNode } from 'react';
import { Paginacao, EstadoErro } from '@/components/ui';
import {
  MENSAGEM_COMPRAS_AVISO_LIMITE,
  mensagemComprasNomeItens,
  type ItemComprasContado,
} from '@/lib/mensagens';
import { LINHAS_MAXIMAS_LISTAGEM } from '@/features/plataforma/compartilhado/parametrosListagem';
import { TotalEncontrado } from '@/features/plataforma/compartilhado/TotalEncontrado';

/** Campos da página que o cartão usa (total real, aviso de limite e paginação). */
export interface PaginaCartaoCompras {
  total: number;
  limiteAtingido: boolean;
  pagina: number;
  tamanhoPagina: number;
}

export interface ErroCartaoCompras {
  titulo: string;
  mensagem: string;
  aoTentarNovamente: () => void;
  tentando: boolean;
}

export interface CartaoListaComGavetaProps {
  /** Página carregada (undefined enquanto a primeira resposta não chega). */
  dados: PaginaCartaoCompras | undefined;
  /** Item contado no total ("reserva", "locação", "venda", "proposta"). */
  item: ItemComprasContado;
  /**
   * Erro da lista: sem página carregada, mostra o estado de erro no lugar da tabela. Com página carregada, a página
   * antiga continua na tela, como nas outras listas da área.
   */
  erro: ErroCartaoCompras | undefined;
  /** A tabela (com o estado vazio dentro dela). */
  tabela: ReactNode;
  aoMudarPagina: (pagina: number) => void;
  /** Busca em andamento: a paginação fica desabilitada. */
  buscando: boolean;
}

/**
 * Cartão da lista das telas de compras: total real em cima, aviso de corte quando passa de 100, tabela e paginação com o
 * total limitado a 100. O total com zero resultados não aparece (fica só o estado vazio da tabela).
 */
export function CartaoListaComGaveta({
  dados,
  item,
  erro,
  tabela,
  aoMudarPagina,
  buscando,
}: CartaoListaComGavetaProps) {
  const totalExibido = dados === undefined ? 0 : Math.min(dados.total, LINHAS_MAXIMAS_LISTAGEM);
  return (
    <section className="overflow-hidden rounded-cartao bg-branco shadow-cartao">
      {erro !== undefined && dados === undefined ? (
        <EstadoErro
          titulo={erro.titulo}
          mensagem={erro.mensagem}
          aoTentarNovamente={erro.aoTentarNovamente}
          tentando={erro.tentando}
        />
      ) : (
        <>
          {dados !== undefined && dados.total > 0 && (
            <div className="border-b border-borda px-4 py-3">
              <TotalEncontrado item={item} total={dados.total} />
            </div>
          )}
          {dados?.limiteAtingido && (
            <output className="block border-b border-borda bg-steel-fundo px-4 py-3 text-corpo-denso text-texto">
              {MENSAGEM_COMPRAS_AVISO_LIMITE}
            </output>
          )}
          {tabela}
          {dados && (
            <div className="border-t border-borda">
              <Paginacao
                pagina={dados.pagina}
                tamanhoPagina={dados.tamanhoPagina}
                total={totalExibido}
                aoMudarPagina={aoMudarPagina}
                desabilitada={buscando}
                rotuloItens={mensagemComprasNomeItens(item, totalExibido)}
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
