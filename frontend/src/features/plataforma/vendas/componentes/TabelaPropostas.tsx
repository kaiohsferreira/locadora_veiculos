import { CelulaLocadora } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { ReactNode } from 'react';
import { Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda } from '@/lib/formatters';
import {
  MENSAGEM_COMPRAS_ABA_PROPOSTAS,
  MENSAGEM_COMPRAS_COLUNA_DATA_PROPOSTA,
  MENSAGEM_COMPRAS_COLUNA_ENTRADA,
  MENSAGEM_COMPRAS_COLUNA_LOCADORA,
  MENSAGEM_COMPRAS_COLUNA_NUMERO,
  MENSAGEM_COMPRAS_COLUNA_PARCELAS,
  MENSAGEM_COMPRAS_COLUNA_SITUACAO,
  MENSAGEM_COMPRAS_COLUNA_VALOR_VEICULO,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  ROTULO_COMPRAS_SITUACAO_PROPOSTA,
  mensagemComprasParcelas,
} from '@/lib/mensagens';
import { formatarDataHoraPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import { juntarPartes, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { ehCliqueSimples } from '@/features/plataforma/compartilhado/cliqueSimples';
import type { LinhaProposta } from '@/types/plataformaCompras';

export interface TabelaPropostasProps {
  itens: readonly LinhaProposta[];
  carregando: boolean;
  vazio?: ReactNode;
  /** Endereço que abre a gaveta da proposta (o link do número). */
  hrefGaveta: (idProposta: number) => string;
  /** Abre a gaveta; o link que foi clicado recebe o foco de volta quando ela fecha. */
  aoAbrir: (idProposta: number, gatilho: HTMLElement) => void;
}

/**
 * Lista de propostas de compra de todas as locadoras (as quatro situações). Só consulta: nenhum botão de ação. A placa não
 * aparece aqui. A data da proposta é DateTime. Valores e parcelas por linha; nenhuma soma.
 */
export function TabelaPropostas({ itens, carregando, vazio, hrefGaveta, aoAbrir }: TabelaPropostasProps) {
  const colunas: ColunaTabela<LinhaProposta>[] = [
    {
      chave: 'numero',
      titulo: MENSAGEM_COMPRAS_COLUNA_NUMERO,
      classe: 'whitespace-nowrap',
      renderizar: (proposta) => (
        <a
          href={hrefGaveta(proposta.idPropostaCompra)}
          onClick={(evento) => {
            if (!ehCliqueSimples(evento)) return;
            evento.preventDefault();
            aoAbrir(proposta.idPropostaCompra, evento.currentTarget);
          }}
          className="font-semibold text-navy underline-offset-2 hover:underline"
        >
          {proposta.idPropostaCompra}
        </a>
      ),
    },
    {
      chave: 'locadora',
      titulo: MENSAGEM_COMPRAS_COLUNA_LOCADORA,
      classe: 'max-w-0 w-full min-w-56',
      renderizar: (proposta) => (
          <CelulaLocadora nome={proposta.nomeLocadora} cidade={proposta.cidadeLocadora} uf={proposta.ufLocadora} desativada={proposta.locadoraDesativada} />
      ),
    },
    {
      chave: 'veiculo',
      titulo: MENSAGEM_COMPRAS_COLUNA_VEICULO,
      classe: 'max-w-0 w-full min-w-56',
      renderizar: (proposta) => {
        const texto = textoOuAusente(
          juntarPartes([proposta.marcaVeiculo, proposta.modeloVeiculo, String(proposta.anoModelo)], ' '),
        );
        return (
          <span className="block truncate text-texto" title={texto}>
            {texto}
          </span>
        );
      },
    },
    {
      chave: 'dataProposta',
      titulo: MENSAGEM_COMPRAS_COLUNA_DATA_PROPOSTA,
      classe: 'whitespace-nowrap',
      renderizar: (proposta) => <span className="tabular-nums">{formatarDataHoraPlataforma(proposta.dataProposta)}</span>,
    },
    {
      chave: 'situacao',
      titulo: MENSAGEM_COMPRAS_COLUNA_SITUACAO,
      classe: 'whitespace-nowrap',
      renderizar: (proposta) => ROTULO_COMPRAS_SITUACAO_PROPOSTA[proposta.situacao],
    },
    {
      chave: 'valorVeiculo',
      titulo: MENSAGEM_COMPRAS_COLUNA_VALOR_VEICULO,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (proposta) => <span className="tabular-nums">{formatarMoeda(proposta.valorVenda)}</span>,
    },
    {
      chave: 'entrada',
      titulo: MENSAGEM_COMPRAS_COLUNA_ENTRADA,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (proposta) => <span className="tabular-nums">{formatarMoeda(proposta.valorEntrada)}</span>,
    },
    {
      chave: 'parcelas',
      titulo: MENSAGEM_COMPRAS_COLUNA_PARCELAS,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (proposta) => (
        <span className="tabular-nums">
          {mensagemComprasParcelas(proposta.numeroParcelas, formatarMoeda(proposta.valorParcela))}
        </span>
      ),
    },
  ];

  return (
    <Tabela<LinhaProposta>
      colunas={colunas}
      dados={itens}
      obterChave={(proposta) => proposta.idPropostaCompra}
      legenda={MENSAGEM_COMPRAS_ABA_PROPOSTAS}
      carregando={carregando}
      vazio={vazio}
    />
  );
}
