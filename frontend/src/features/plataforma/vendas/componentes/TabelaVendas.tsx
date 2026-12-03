import { CelulaLocadora } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { ReactNode } from 'react';
import { Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda } from '@/lib/formatters';
import {
  MENSAGEM_COMPRAS_COLUNA_DATA_VENDA,
  MENSAGEM_COMPRAS_COLUNA_DOCUMENTACAO,
  MENSAGEM_COMPRAS_COLUNA_FORMA,
  MENSAGEM_COMPRAS_COLUNA_LOCADORA,
  MENSAGEM_COMPRAS_COLUNA_NUMERO,
  MENSAGEM_COMPRAS_COLUNA_VALOR_VENDA,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  MENSAGEM_COMPRAS_ABA_VENDAS,
  ROTULO_COMPRAS_ESTAGIO_VENDA,
  ROTULO_COMPRAS_FORMA_VENDA,
} from '@/lib/mensagens';
import { formatarDataPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import { juntarPartes, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { ehCliqueSimples } from '@/features/plataforma/compartilhado/cliqueSimples';
import type { LinhaVenda } from '@/types/plataformaCompras';

export interface TabelaVendasProps {
  itens: readonly LinhaVenda[];
  carregando: boolean;
  vazio?: ReactNode;
  /** Endereço que abre a gaveta da venda (o link do número). */
  hrefGaveta: (idVenda: number) => string;
  /** Abre a gaveta; o link que foi clicado recebe o foco de volta quando ela fecha. */
  aoAbrir: (idVenda: number, gatilho: HTMLElement) => void;
}

/**
 * Lista de vendas de seminovos de todas as locadoras. Só consulta: nenhum botão de ação. A placa não aparece aqui (só na
 * gaveta). A data da venda é DateOnly e é cortada do texto, sem fuso. Valores por linha; nenhuma soma.
 */
export function TabelaVendas({ itens, carregando, vazio, hrefGaveta, aoAbrir }: TabelaVendasProps) {
  const colunas: ColunaTabela<LinhaVenda>[] = [
    {
      chave: 'numero',
      titulo: MENSAGEM_COMPRAS_COLUNA_NUMERO,
      classe: 'whitespace-nowrap',
      renderizar: (venda) => (
        <a
          href={hrefGaveta(venda.idVenda)}
          onClick={(evento) => {
            if (!ehCliqueSimples(evento)) return;
            evento.preventDefault();
            aoAbrir(venda.idVenda, evento.currentTarget);
          }}
          className="font-semibold text-navy underline-offset-2 hover:underline"
        >
          {venda.idVenda}
        </a>
      ),
    },
    {
      chave: 'locadora',
      titulo: MENSAGEM_COMPRAS_COLUNA_LOCADORA,
      classe: 'max-w-0 w-full min-w-56',
      renderizar: (venda) => (
          <CelulaLocadora nome={venda.nomeLocadora} cidade={venda.cidadeLocadora} uf={venda.ufLocadora} desativada={venda.locadoraDesativada} />
      ),
    },
    {
      chave: 'veiculo',
      titulo: MENSAGEM_COMPRAS_COLUNA_VEICULO,
      classe: 'max-w-0 w-full min-w-56',
      renderizar: (venda) => {
        const texto = textoOuAusente(juntarPartes([venda.marcaVeiculo, venda.modeloVeiculo, String(venda.anoModelo)], ' '));
        return (
          <span className="block truncate text-texto" title={texto}>
            {texto}
          </span>
        );
      },
    },
    {
      chave: 'dataVenda',
      titulo: MENSAGEM_COMPRAS_COLUNA_DATA_VENDA,
      classe: 'whitespace-nowrap',
      renderizar: (venda) => <span className="tabular-nums">{formatarDataPlataforma(venda.dataVenda)}</span>,
    },
    {
      chave: 'forma',
      titulo: MENSAGEM_COMPRAS_COLUNA_FORMA,
      classe: 'whitespace-nowrap',
      renderizar: (venda) => ROTULO_COMPRAS_FORMA_VENDA[venda.formaPagamento],
    },
    {
      chave: 'documentacao',
      titulo: MENSAGEM_COMPRAS_COLUNA_DOCUMENTACAO,
      classe: 'whitespace-nowrap',
      renderizar: (venda) => ROTULO_COMPRAS_ESTAGIO_VENDA[venda.statusDocumentacao],
    },
    {
      chave: 'valorVenda',
      titulo: MENSAGEM_COMPRAS_COLUNA_VALOR_VENDA,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (venda) => <span className="tabular-nums">{formatarMoeda(venda.valorVenda)}</span>,
    },
  ];

  return (
    <Tabela<LinhaVenda>
      colunas={colunas}
      dados={itens}
      obterChave={(venda) => venda.idVenda}
      legenda={MENSAGEM_COMPRAS_ABA_VENDAS}
      carregando={carregando}
      vazio={vazio}
    />
  );
}
