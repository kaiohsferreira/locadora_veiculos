import type { ReactNode } from 'react';
import { EstadoErro, Paginacao } from '@/components/ui';
import {
  MENSAGEM_COMPRAS_AVISO_LIMITE,
  mensagemComprasNomeItens,
  mensagemComprasPeriodoAplicado,
  type ItemComprasContado,
} from '@/lib/mensagens';
import { formatarDataPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import { LINHAS_MAXIMAS_LISTAGEM } from '@/features/plataforma/compartilhado/parametrosListagem';
import { TotalEncontrado } from '@/features/plataforma/compartilhado/TotalEncontrado';

/** Campos da página que o cartão usa (total real, aviso de limite e paginação). */
export interface PaginaCartaoCompras {
  total: number;
  limiteAtingido: boolean;
  pagina: number;
  tamanhoPagina: number;
  /** Período que o servidor aplicou (dd/MM/aaaa no contrato): entra no rodapé, como no protótipo. */
  de?: string | null;
  ate?: string | null;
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
  /** Item contado no resumo da paginação ("reserva", "locação", "venda", "proposta"). */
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
 * Texto que vem depois do número no rodapé: "vendas. Período de 01/12/2026 até 11/12/2026." (protótipo `PlVendas`). Sem
 * período aplicado, só o nome do item.
 */
function rotuloDoRodape(item: ItemComprasContado, total: number, dados: PaginaCartaoCompras | undefined): string {
  const nome = mensagemComprasNomeItens(item, total);
  const periodo = textoDoPeriodo(dados);
  return periodo === null ? nome : `${nome}. ${periodo}`;
}

/** "Período de 01/12/2026 até 11/12/2026.", ou null quando o servidor não devolveu período. */
function textoDoPeriodo(dados: PaginaCartaoCompras | undefined): string | null {
  if (dados?.de == null || dados.ate == null) return null;
  return mensagemComprasPeriodoAplicado(formatarDataPlataforma(dados.de), formatarDataPlataforma(dados.ate));
}

/**
 * Lista das telas de compras, sem caixa (protótipo `PlReservas.html`): o total encontrado (o número real, como antes),
 * aviso de corte quando passa de 100, a tabela e o rodapé "Exibindo 1 a 6 de 100 reservas" com Anterior e Próxima.
 * A paginação para em 100, o limite da consulta.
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
    <section className="flex flex-col gap-4">
      {erro !== undefined && dados === undefined ? (
        <EstadoErro
          titulo={erro.titulo}
          mensagem={erro.mensagem}
          aoTentarNovamente={erro.aoTentarNovamente}
          tentando={erro.tentando}
        />
      ) : (
        <>
          {dados !== undefined && dados.total > 0 && <TotalEncontrado item={item} total={dados.total} />}
          {dados?.limiteAtingido && (
            <output className="block rounded-bloco bg-cinza-medio p-4 text-apoio-leitura text-texto-apoio-escuro">
              {MENSAGEM_COMPRAS_AVISO_LIMITE}
            </output>
          )}
          {tabela}
          {dados !== undefined && dados.total === 0 && textoDoPeriodo(dados) !== null && (
            // Sem linhas não há rodapé de paginação: o período aparece sozinho, como o servidor o devolveu.
            <p className="text-corpo-denso text-texto-secundario">{textoDoPeriodo(dados)}</p>
          )}
          {dados && (
            <Paginacao
              variante="textual"
              pagina={dados.pagina}
              tamanhoPagina={dados.tamanhoPagina}
              total={totalExibido}
              aoMudarPagina={aoMudarPagina}
              desabilitada={buscando}
              rotuloItens={rotuloDoRodape(item, totalExibido, dados)}
            />
          )}
        </>
      )}
    </section>
  );
}
