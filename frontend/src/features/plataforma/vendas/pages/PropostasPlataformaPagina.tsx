import { useOutletContext, useSearchParams } from 'react-router-dom';
import { EstadoVazio, Select } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_COMPRAS_CODIGO_PROPOSTA,
  MENSAGEM_COMPRAS_ERRO_PROPOSTAS,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO_TODAS,
  MENSAGEM_COMPRAS_MENU_VENDAS,
  MENSAGEM_COMPRAS_VAZIO_PROPOSTAS,
  MENSAGEM_COMPRAS_VAZIO_PROPOSTAS_COM_FILTRO,
  ROTULO_COMPRAS_SITUACAO_PROPOSTA,
} from '@/lib/mensagens';
import { useLocadorasOpcoesPlataforma } from '@/features/plataforma/compartilhado/hooks/useLocadorasOpcoesPlataforma';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import { CartaoListaComGaveta } from '@/features/plataforma/compartilhado/CartaoListaComGaveta';
import { useListaComGaveta } from '@/features/plataforma/compartilhado/useListaComGaveta';
import {
  PARAMETRO_ATE,
  PARAMETRO_DE,
  PARAMETRO_LOCADORA,
  PARAMETRO_SITUACAO,
  lerEstadoListagem,
  montarBuscaListagem,
  montarFiltroLista,
  temFiltroListagem,
} from '@/features/plataforma/compartilhado/parametrosListagem';
import type { FiltroPropostas, SituacaoPropostaCompra } from '@/types/plataformaCompras';
import { FiltrosCompras } from '@/features/plataforma/compartilhado/FiltrosCompras';
import { GavetaProposta } from '../componentes/GavetaProposta';
import { TabelaPropostas } from '../componentes/TabelaPropostas';
import { usePropostasPlataforma, opcoesDetalheProposta, usePropostaPlataforma } from '../hooks/usePropostasPlataforma';
import { PARAMETRO_PROPOSTA, SITUACOES_PROPOSTA } from '../listagem/parametros';

/**
 * Propostas de compra de todas as locadoras (administrador geral). As quatro situações entram. Só consulta:
 * nenhum botão de ação. Abre pelo número (sem prefixo). O foco segue a regra da lista de aluguéis.
 */
export default function PropostasPlataformaPagina() {
  useTituloDocumento(MENSAGEM_COMPRAS_MENU_VENDAS);
  const { refTitulo, refFocoAba, slotCodigo } = useOutletContext<ContextoAbasPlataforma>();
  const [busca, definirBusca] = useSearchParams();
  const estado = lerEstadoListagem(busca, SITUACOES_PROPOSTA, PARAMETRO_PROPOSTA);
  const filtro: FiltroPropostas = montarFiltroLista<SituacaoPropostaCompra>(estado);

  const consulta = usePropostasPlataforma(filtro);
  const dados = consulta.data;
  const detalhe = usePropostaPlataforma(estado.idGaveta);
  const opcoesLocadora = useLocadorasOpcoesPlataforma();
  const lista = useListaComGaveta({
    refTitulo,
    refFocoAba,
    definirBusca,
    idGaveta: estado.idGaveta,
    parametroGaveta: PARAMETRO_PROPOSTA,
    buscando: consulta.isFetching,
    temDados: dados !== undefined,
    pagina: estado.pagina,
    busca,
    total: consulta.isPlaceholderData ? undefined : dados?.total,
    opcoesDetalhe: opcoesDetalheProposta,
  });

  const comFiltro = temFiltroListagem(estado);

  return (
    <div className="flex flex-col gap-6">
      <FiltrosCompras
        idLocadora={estado.idLocadora}
        aoMudarLocadora={(id) => lista.alterarFiltro({ [PARAMETRO_LOCADORA]: id === undefined ? undefined : String(id) })}
        opcoesLocadora={opcoesLocadora.data?.itens ?? []}
        erroLocadoras={opcoesLocadora.isError}
        carregandoLocadoras={opcoesLocadora.isPending}
        truncadoLocadoras={opcoesLocadora.data?.truncado ?? false}
        limiteLocadoras={opcoesLocadora.data?.limite ?? 0}
        extras={
          <div className="w-full sm:w-56">
            <Select
              rotulo={MENSAGEM_COMPRAS_FILTRO_SITUACAO}
              opcoes={SITUACOES_PROPOSTA.map((valor: SituacaoPropostaCompra) => ({
                valor,
                rotulo: ROTULO_COMPRAS_SITUACAO_PROPOSTA[valor],
              }))}
              opcaoVazia={MENSAGEM_COMPRAS_FILTRO_SITUACAO_TODAS}
              value={estado.situacao ?? ''}
              onChange={(evento) =>
                lista.alterarFiltro({ [PARAMETRO_SITUACAO]: evento.target.value === '' ? undefined : evento.target.value })
              }
            />
          </div>
        }
        periodo={dados === undefined ? undefined : { de: dados.de, ate: dados.ate }}
        aoAplicarPeriodo={(periodo) => lista.alterarFiltro({ [PARAMETRO_DE]: periodo.de, [PARAMETRO_ATE]: periodo.ate })}
        rotuloCodigo={MENSAGEM_COMPRAS_CODIGO_PROPOSTA}
        aoAbrirCodigo={(id) => void lista.abrirPorNumero(id)}
        comFiltro={comFiltro}
        aoLimparFiltros={lista.limparFiltros}
        erroCodigo={lista.erroCodigo}
        abrindoCodigo={lista.abrindoCodigo}
        slotCodigo={slotCodigo}
      />

      <CartaoListaComGaveta
        dados={dados}
        item="proposta"
        buscando={consulta.isFetching}
        aoMudarPagina={lista.mudarPagina}
        erro={
          consulta.isError
            ? {
                titulo: MENSAGEM_COMPRAS_ERRO_PROPOSTAS,
                mensagem: obterMensagemErro(consulta.error),
                aoTentarNovamente: () => void consulta.refetch(),
                tentando: consulta.isFetching,
              }
            : undefined
        }
        tabela={
          <TabelaPropostas
            itens={dados?.itens ?? []}
            carregando={consulta.isPending}
            hrefGaveta={(id) => `?${montarBuscaListagem(busca, { [PARAMETRO_PROPOSTA]: String(id) }).toString()}`}
            aoAbrir={lista.abrirGaveta}
            vazio={
              <EstadoVazio titulo={comFiltro ? MENSAGEM_COMPRAS_VAZIO_PROPOSTAS_COM_FILTRO : MENSAGEM_COMPRAS_VAZIO_PROPOSTAS} />
            }
          />
        }
      />

      {estado.idGaveta !== null && (
        <GavetaProposta consulta={detalhe} refGatilho={lista.refGatilho} aoFechar={lista.fecharGaveta} />
      )}
    </div>
  );
}
