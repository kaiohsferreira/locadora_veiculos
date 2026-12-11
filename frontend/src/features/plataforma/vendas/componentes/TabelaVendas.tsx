import { CelulaLocadora } from '@/features/plataforma/compartilhado/LocadoraCompras';
import type { ReactNode } from 'react';
import { Tabela, type ColunaTabela } from '@/components/ui';
import { formatarMoeda } from '@/lib/formatters';
import {
  MENSAGEM_COMPRAS_COLUNA_CODIGO,
  MENSAGEM_COMPRAS_COLUNA_DATA_VENDA,
  MENSAGEM_COMPRAS_COLUNA_DOCUMENTACAO,
  MENSAGEM_COMPRAS_COLUNA_FORMA,
  MENSAGEM_COMPRAS_COLUNA_LOCADORA,
  MENSAGEM_COMPRAS_COLUNA_VALOR_VENDA,
  MENSAGEM_COMPRAS_COLUNA_VEICULO,
  MENSAGEM_COMPRAS_ABA_VENDAS,
  ROTULO_COMPRAS_ESTAGIO_VENDA,
  ROTULO_COMPRAS_FORMA_VENDA,
  mensagemComprasEstagio,
  mensagemComprasNumeroCodigo,
} from '@/lib/mensagens';
import { formatarDataPlataforma } from '@/features/plataforma/compartilhado/datasPlataforma';
import { juntarPartes, textoOuAusente } from '@/features/plataforma/compartilhado/apresentacao';
import { ehCliqueSimples } from '@/features/plataforma/compartilhado/cliqueSimples';
import type { EstagioDocumentacaoVenda, LinhaVenda } from '@/types/plataformaCompras';

export interface TabelaVendasProps {
  itens: readonly LinhaVenda[];
  carregando: boolean;
  vazio?: ReactNode;
  /** Endereço que abre a gaveta da venda (o link do número). */
  hrefGaveta: (idVenda: number) => string;
  /** Abre a gaveta; o link que foi clicado recebe o foco de volta quando ela fecha. */
  aoAbrir: (idVenda: number, gatilho: HTMLElement) => void;
}

/** Posição de cada estágio da documentação na barra (a API tem três estágios, em ordem). */
const POSICAO_ESTAGIO: Readonly<Record<EstagioDocumentacaoVenda, number>> = {
  PENDENTE: 1,
  EM_TRANSFERENCIA: 2,
  CONCLUIDA: 3,
};
const TOTAL_ESTAGIOS = 3;

/**
 * Documentação da venda (protótipo `PlVendas.html`): uma barra de três segmentos, preenchidos até o estágio atual, e o rótulo do
 * estágio embaixo. O texto do rótulo é o que diz a situação; a barra só reforça.
 */
function IndicadorDocumentacao({ estagio }: { estagio: EstagioDocumentacaoVenda }) {
  const posicao = POSICAO_ESTAGIO[estagio];
  return (
    <div className="flex flex-col gap-1">
      {/* `figure` com nome acessível ("Estágio N de 3"): a barra é só desenho, os segmentos ficam ocultos para leitor de tela. */}
      <figure aria-label={mensagemComprasEstagio(posicao, TOTAL_ESTAGIOS)} className="m-0 flex w-28 gap-1">
        {Array.from({ length: TOTAL_ESTAGIOS }, (_, indice) => (
          <i
            key={indice}
            aria-hidden="true"
            className={`h-1.5 flex-1 rounded-full ${indice < posicao ? 'bg-preto' : 'bg-linha'}`}
          />
        ))}
      </figure>
      <span className="text-corpo-denso text-texto-secundario">{ROTULO_COMPRAS_ESTAGIO_VENDA[estagio]}</span>
    </div>
  );
}

/**
 * Lista de vendas de seminovos de todas as locadoras. Só consulta: nenhum botão de ação. A placa não aparece aqui (só na
 * gaveta). A data da venda é DateOnly e é cortada do texto, sem fuso. Valores por linha; nenhuma soma.
 */
export function TabelaVendas({ itens, carregando, vazio, hrefGaveta, aoAbrir }: TabelaVendasProps) {
  const colunas: ColunaTabela<LinhaVenda>[] = [
    {
      chave: 'numero',
      titulo: MENSAGEM_COMPRAS_COLUNA_CODIGO,
      classe: 'whitespace-nowrap',
      renderizar: (venda) => (
        <a
          href={hrefGaveta(venda.idVenda)}
          onClick={(evento) => {
            if (!ehCliqueSimples(evento)) return;
            evento.preventDefault();
            aoAbrir(venda.idVenda, evento.currentTarget);
          }}
          className="inline-flex min-h-10 items-center font-semibold text-preto underline-offset-2 hover:underline"
        >
          {mensagemComprasNumeroCodigo(venda.idVenda)}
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
          <span className="block truncate text-preto" title={texto}>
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
      renderizar: (venda) => <span className="text-preto">{ROTULO_COMPRAS_FORMA_VENDA[venda.formaPagamento]}</span>,
    },
    {
      chave: 'documentacao',
      titulo: MENSAGEM_COMPRAS_COLUNA_DOCUMENTACAO,
      classe: 'whitespace-nowrap',
      renderizar: (venda) => <IndicadorDocumentacao estagio={venda.statusDocumentacao} />,
    },
    {
      chave: 'valorVenda',
      titulo: MENSAGEM_COMPRAS_COLUNA_VALOR_VENDA,
      alinhamento: 'direita',
      classe: 'whitespace-nowrap',
      renderizar: (venda) => <span className="font-semibold tabular-nums">{formatarMoeda(venda.valorVenda)}</span>,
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
