import { useOutletContext, useSearchParams } from 'react-router-dom';
import { EstadoVazio, Select } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { ROTULO_STATUS_LOCACAO } from '@/types/enums';
import {
  MENSAGEM_COMPRAS_CODIGO_LOCACAO,
  MENSAGEM_COMPRAS_ERRO_LOCACOES,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO_TODAS,
  MENSAGEM_COMPRAS_MENU_ALUGUEIS,
  MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO,
  MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ATRASADAS,
  MENSAGEM_COMPRAS_VAZIO_LOCACOES,
  MENSAGEM_COMPRAS_VAZIO_LOCACOES_COM_FILTRO,
} from '@/lib/mensagens';
import { useLocadorasOpcoesPlataforma } from '@/features/plataforma/compartilhado/hooks/useLocadorasOpcoesPlataforma';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { FiltroLocacoes, SituacaoLocacao } from '@/types/plataformaCompras';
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
import { FiltrosCompras } from '@/features/plataforma/compartilhado/FiltrosCompras';
import { GavetaLocacao } from '../componentes/GavetaLocacao';
import { TabelaLocacoes } from '../componentes/TabelaLocacoes';
import { opcoesDetalheLocacao, useLocacaoPlataforma } from '../hooks/useLocacaoPlataforma';
import { useLocacoesPlataforma } from '../hooks/useLocacoesPlataforma';
import { PARAMETRO_LOCACAO, SITUACOES_LOCACAO } from '../listagem/parametros';

/**
 * Rótulo do FILTRO de situação. EM_ANDAMENTO inclui as atrasadas, e o filtro diz isso. Na linha e na gaveta, a situação
 * continua com ROTULO_STATUS_LOCACAO (singular, "Atrasada").
 */
function rotuloSituacaoDoFiltro(situacao: SituacaoLocacao): string {
  if (situacao === 'EM_ANDAMENTO') return MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ANDAMENTO;
  if (situacao === 'ATRASADA') return MENSAGEM_COMPRAS_SITUACAO_LOCACAO_ATRASADAS;
  return ROTULO_STATUS_LOCACAO[situacao];
}

/**
 * Locações de todas as locadoras (administrador geral). Filtros, página e gaveta moram no endereço da tela.
 * Só consulta: nenhum botão de ação. Abre pelo número (não há código de exibição para a locação). O foco segue a regra da
 * reserva: título ao entrar e ao trocar de página, e o link da linha ao fechar a gaveta.
 */
export default function LocacoesPlataformaPagina() {
  useTituloDocumento(MENSAGEM_COMPRAS_MENU_ALUGUEIS);
  const { refTitulo, refFocoAba, slotCodigo } = useOutletContext<ContextoAbasPlataforma>();
  const [busca, definirBusca] = useSearchParams();
  const estado = lerEstadoListagem(busca, SITUACOES_LOCACAO, PARAMETRO_LOCACAO);
  const filtro: FiltroLocacoes = montarFiltroLista<SituacaoLocacao>(estado);

  const consulta = useLocacoesPlataforma(filtro);
  const dados = consulta.data;
  const detalhe = useLocacaoPlataforma(estado.idGaveta);
  const opcoesLocadora = useLocadorasOpcoesPlataforma();
  const lista = useListaComGaveta({
    refTitulo,
    refFocoAba,
    definirBusca,
    idGaveta: estado.idGaveta,
    parametroGaveta: PARAMETRO_LOCACAO,
    buscando: consulta.isFetching,
    temDados: dados !== undefined,
    pagina: estado.pagina,
    busca,
    total: consulta.isPlaceholderData ? undefined : dados?.total,
    opcoesDetalhe: opcoesDetalheLocacao,
  });

  const comFiltro = temFiltroListagem(estado);
  const opcoesSituacao = SITUACOES_LOCACAO.map((situacao: SituacaoLocacao) => ({
    valor: situacao,
    rotulo: rotuloSituacaoDoFiltro(situacao),
  }));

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
              opcoes={opcoesSituacao}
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
        rotuloCodigo={MENSAGEM_COMPRAS_CODIGO_LOCACAO}
        aceitaPrefixoCodigo={false}
        aoAbrirCodigo={(id) => void lista.abrirPorNumero(id)}
        comFiltro={comFiltro}
        aoLimparFiltros={lista.limparFiltros}
        erroCodigo={lista.erroCodigo}
        abrindoCodigo={lista.abrindoCodigo}
        slotCodigo={slotCodigo}
      />

      <CartaoListaComGaveta
        dados={dados}
        item="locacao"
        buscando={consulta.isFetching}
        aoMudarPagina={lista.mudarPagina}
        erro={
          consulta.isError
            ? {
                titulo: MENSAGEM_COMPRAS_ERRO_LOCACOES,
                mensagem: obterMensagemErro(consulta.error),
                aoTentarNovamente: () => void consulta.refetch(),
                tentando: consulta.isFetching,
              }
            : undefined
        }
        tabela={
          <TabelaLocacoes
            itens={dados?.itens ?? []}
            carregando={consulta.isPending}
            hrefGaveta={(id) => `?${montarBuscaListagem(busca, { [PARAMETRO_LOCACAO]: String(id) }).toString()}`}
            aoAbrir={lista.abrirGaveta}
            vazio={
              <EstadoVazio titulo={comFiltro ? MENSAGEM_COMPRAS_VAZIO_LOCACOES_COM_FILTRO : MENSAGEM_COMPRAS_VAZIO_LOCACOES} />
            }
          />
        }
      />

      {estado.idGaveta !== null && (
        <GavetaLocacao consulta={detalhe} refGatilho={lista.refGatilho} aoFechar={lista.fecharGaveta} />
      )}
    </div>
  );
}
