import { CelulaLocadora } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { ReactNode } from 'react';
import { Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda } from '@/lib/formatters';
import {
  MENSAGEM_COMPRAS_ABA_PROPOSTAS,
  MENSAGEM_COMPRAS_COLUNA_CODIGO,
  MENSAGEM_COMPRAS_COLUNA_DATA_PROPOSTA,
  MENSAGEM_COMPRAS_COLUNA_ENTRADA,
  MENSAGEM_COMPRAS_COLUNA_LOCADORA,
  MENSAGEM_COMPRAS_COLUNA_PARCELAS,
  MENSAGEM_COMPRAS_COLUNA_SITUACAO,
  MENSAGEM_COMPRAS_COLUNA_VALOR_VEICULO,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  ROTULO_COMPRAS_SITUACAO_PROPOSTA,
  mensagemComprasNumeroCodigo,
  mensagemComprasParcelas,
} from '@/lib/mensagens';
import { formatarDataHoraPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import { juntarPartes, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { ehCliqueSimples } from '@/features/plataforma/compartilhado/cliqueSimples';
import type { LinhaProposta, SituacaoPropostaCompra } from '@/types/plataformaCompras';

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
 * Tom do selo da situação da proposta, como no protótipo `PlPropostas`: aceita = verde, aguardando resposta = laranja,
 * recusada = vermelho. Cancelada (o "Expirada" do protótipo) fica neutra.
 */
function tomSituacaoProposta(situacao: SituacaoPropostaCompra): 'sucesso' | 'pendente' | 'perigo' | 'neutro' {
  if (situacao === 'ACEITA') return 'sucesso';
  if (situacao === 'ENVIADA') return 'pendente';
  if (situacao === 'RECUSADA') return 'perigo';
  return 'neutro';
}

/**
 * Lista de propostas de compra de todas as locadoras (as quatro situações). Só consulta: nenhum botão de ação. A placa não
 * aparece aqui. A data da proposta é DateTime. Valores e parcelas por linha; nenhuma soma.
 */
export function TabelaPropostas({ itens, carregando, vazio, hrefGaveta, aoAbrir }: TabelaPropostasProps) {
  const colunas: ColunaTabela<LinhaProposta>[] = [
    {
      chave: 'numero',
      titulo: MENSAGEM_COMPRAS_COLUNA_CODIGO,
      classe: 'whitespace-nowrap',
      renderizar: (proposta) => (
        <a
          href={hrefGaveta(proposta.idPropostaCompra)}
          onClick={(evento) => {
            if (!ehCliqueSimples(evento)) return;
            evento.preventDefault();
            aoAbrir(proposta.idPropostaCompra, evento.currentTarget);
          }}
          className="inline-flex min-h-10 items-center font-semibold text-preto underline-offset-2 hover:underline"
        >
          {mensagemComprasNumeroCodigo(proposta.idPropostaCompra)}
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
          <span className="block truncate text-preto" title={texto}>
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
    {
      chave: 'situacao',
      titulo: MENSAGEM_COMPRAS_COLUNA_SITUACAO,
      classe: 'whitespace-nowrap',
      renderizar: (proposta) => (
        <Etiqueta rotulo={ROTULO_COMPRAS_SITUACAO_PROPOSTA[proposta.situacao]} tom={tomSituacaoProposta(proposta.situacao)} />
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
