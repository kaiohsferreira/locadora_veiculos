import { CelulaLocadora } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { ReactNode } from 'react';
import { Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda } from '@/lib/formatters';
import { formatarDataHoraPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import {
  MENSAGEM_COMPRAS_ABA_LOCACOES,
  MENSAGEM_COMPRAS_COLUNA_CODIGO,
  MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_EFETIVA,
  MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA,
  MENSAGEM_COMPRAS_COLUNA_DIARIA,
  MENSAGEM_COMPRAS_COLUNA_LOCADORA,
  MENSAGEM_COMPRAS_COLUNA_RESERVA_ORIGEM,
  MENSAGEM_COMPRAS_COLUNA_RETIRADA,
  MENSAGEM_COMPRAS_COLUNA_SITUACAO,
  MENSAGEM_COMPRAS_COLUNA_VALOR_TOTAL,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  MENSAGEM_COMPRAS_VALOR_EM_ABERTO,
  mensagemComprasNumeroCodigo,
} from '@/lib/mensagens';
import { textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { ehCliqueSimples } from '@/features/plataforma/compartilhado/cliqueSimples';
import type { LinhaLocacao } from '@/types/plataformaCompras';
import {
  linhasVeiculo,
  rotuloSituacaoLocacao,
  tomSituacaoLocacao,
} from './apresentacaoAlugueis';

export interface TabelaLocacoesProps {
  itens: readonly LinhaLocacao[];
  carregando: boolean;
  vazio?: ReactNode;
  /** Endereço que abre a gaveta da locação (o link do número). */
  hrefGaveta: (idLocacao: number) => string;
  /** Abre a gaveta; o link que foi clicado recebe o foco de volta quando ela fecha. */
  aoAbrir: (idLocacao: number, gatilho: HTMLElement) => void;
}

/**
 * Lista de locações de todas as locadoras. Só consulta: nenhum botão de ação. O número é o link que abre a gaveta; a placa não
 * aparece aqui. A situação é a que o servidor manda (inclusive "Atrasada"). Valores por linha; nenhuma soma. Locação sem total
 * apurado mostra "Em aberto".
 */
export function TabelaLocacoes({ itens, carregando, vazio, hrefGaveta, aoAbrir }: TabelaLocacoesProps) {
  const colunas: ColunaTabela<LinhaLocacao>[] = [
    {
      chave: 'numero',
      titulo: MENSAGEM_COMPRAS_COLUNA_CODIGO,
      classe: 'whitespace-nowrap',
      renderizar: (locacao) => (
        <a
          href={hrefGaveta(locacao.idLocacao)}
          onClick={(evento) => {
            if (!ehCliqueSimples(evento)) return;
            evento.preventDefault();
            aoAbrir(locacao.idLocacao, evento.currentTarget);
          }}
          className="inline-flex min-h-10 items-center font-semibold text-preto underline-offset-2 hover:underline"
        >
          {mensagemComprasNumeroCodigo(locacao.idLocacao)}
        </a>
      ),
    },
    {
      chave: 'reservaOrigem',
      titulo: MENSAGEM_COMPRAS_COLUNA_RESERVA_ORIGEM,
      classe: 'whitespace-nowrap',
      renderizar: (locacao) => <span className="tabular-nums">{textoOuAusente(locacao.codigoReserva)}</span>,
    },
    {
      chave: 'locadora',
      titulo: MENSAGEM_COMPRAS_COLUNA_LOCADORA,
      classe: 'max-w-0 w-full min-w-56',
      renderizar: (locacao) => (
        <CelulaLocadora nome={locacao.nomeLocadora} cidade={locacao.cidadeLocadora} uf={locacao.ufLocadora} desativada={locacao.locadoraDesativada} />
      ),
    },
    {
      chave: 'veiculo',
      titulo: MENSAGEM_COMPRAS_COLUNA_VEICULO,
      classe: 'max-w-0 w-full min-w-56',
      renderizar: (locacao) => {
        const veiculo = linhasVeiculo(locacao.marcaVeiculo, locacao.modeloVeiculo, null);
        return (
          <span className="block truncate text-preto" title={veiculo.principal}>
            {textoOuAusente(veiculo.principal)}
          </span>
        );
      },
    },
    {
      chave: 'retirada',
      titulo: MENSAGEM_COMPRAS_COLUNA_RETIRADA,
      classe: 'whitespace-nowrap',
      renderizar: (locacao) => <span className="tabular-nums">{formatarDataHoraPlataforma(locacao.dataRetirada)}</span>,
    },
    {
      chave: 'devolucaoPrevista',
      titulo: MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_PREVISTA,
      classe: 'whitespace-nowrap',
      renderizar: (locacao) => <span className="tabular-nums">{formatarDataHoraPlataforma(locacao.dataDevolucaoPrevista)}</span>,
    },
    {
      chave: 'devolucaoEfetiva',
      titulo: MENSAGEM_COMPRAS_COLUNA_DEVOLUCAO_EFETIVA,
      classe: 'whitespace-nowrap',
      renderizar: (locacao) => <span className="tabular-nums">{formatarDataHoraPlataforma(locacao.dataDevolucaoEfetiva)}</span>,
    },
    {
      chave: 'situacao',
      titulo: MENSAGEM_COMPRAS_COLUNA_SITUACAO,
      classe: 'whitespace-nowrap',
      renderizar: (locacao) => (
        <Etiqueta rotulo={rotuloSituacaoLocacao(locacao.situacao)} tom={tomSituacaoLocacao(locacao.situacao)} />
      ),
    },
    {
      chave: 'diaria',
      titulo: MENSAGEM_COMPRAS_COLUNA_DIARIA,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (locacao) => <span className="tabular-nums">{formatarMoeda(locacao.valorDiaria)}</span>,
    },
    {
      chave: 'valorTotal',
      titulo: MENSAGEM_COMPRAS_COLUNA_VALOR_TOTAL,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (locacao) =>
        locacao.valorTotal === null ? (
          <span className="text-texto-secundario">{MENSAGEM_COMPRAS_VALOR_EM_ABERTO}</span>
        ) : (
          <span className="font-semibold tabular-nums">{formatarMoeda(locacao.valorTotal)}</span>
        ),
    },
  ];

  return (
    <Tabela<LinhaLocacao>
      colunas={colunas}
      dados={itens}
      obterChave={(locacao) => locacao.idLocacao}
      legenda={MENSAGEM_COMPRAS_ABA_LOCACOES}
      carregando={carregando}
      vazio={vazio}
    />
  );
}
