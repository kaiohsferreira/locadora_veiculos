import { useOutletContext, useSearchParams } from 'react-router-dom';
import { EstadoVazio, Select } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { ROTULO_STATUS_RESERVA } from '@/types/enums';
import {
  MENSAGEM_COMPRAS_CODIGO_RESERVA,
  MENSAGEM_COMPRAS_ERRO_RESERVAS,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO,
  MENSAGEM_COMPRAS_FILTRO_SITUACAO_TODAS,
  MENSAGEM_COMPRAS_MENU_ALUGUEIS,
  MENSAGEM_COMPRAS_VAZIO_RESERVAS,
  MENSAGEM_COMPRAS_VAZIO_RESERVAS_COM_FILTRO,
} from '@/lib/mensagens';
import { useLocadorasOpcoesPlataforma } from '@/features/plataforma/compartilhado/hooks/useLocadorasOpcoesPlataforma';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import type { FiltroReservas, SituacaoReserva } from '@/types/plataformaCompras';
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
import { GavetaReserva } from '../componentes/GavetaReserva';
import { TabelaReservas } from '../componentes/TabelaReservas';
import { opcoesDetalheReserva, useReservaPlataforma } from '../hooks/useReservaPlataforma';
import { useReservasPlataforma } from '../hooks/useReservasPlataforma';
import { PARAMETRO_RESERVA, SITUACOES_RESERVA } from '../listagem/parametros';

/**
 * Reservas de todas as locadoras (administrador geral). Filtros, página e gaveta moram no endereço da tela.
 * Só consulta: nenhum botão de ação. A gaveta abre pelo código do link da linha ou pelo campo "Abrir reserva pelo código".
 * O foco vai ao título ao entrar e ao trocar de página; ao fechar a gaveta, volta ao link que a abriu.
 */
export default function ReservasPlataformaPagina() {
  useTituloDocumento(MENSAGEM_COMPRAS_MENU_ALUGUEIS);
  const { refTitulo, refFocoAba, slotCodigo } = useOutletContext<ContextoAbasPlataforma>();
  const [busca, definirBusca] = useSearchParams();
  const estado = lerEstadoListagem(busca, SITUACOES_RESERVA, PARAMETRO_RESERVA);
  const filtro: FiltroReservas = montarFiltroLista<SituacaoReserva>(estado);

  const consulta = useReservasPlataforma(filtro);
  const dados = consulta.data;
  const detalhe = useReservaPlataforma(estado.idGaveta);
  const opcoesLocadora = useLocadorasOpcoesPlataforma();
  const lista = useListaComGaveta({
    refTitulo,
    refFocoAba,
    definirBusca,
    idGaveta: estado.idGaveta,
    parametroGaveta: PARAMETRO_RESERVA,
    buscando: consulta.isFetching,
    temDados: dados !== undefined,
    pagina: estado.pagina,
    busca,
    total: consulta.isPlaceholderData ? undefined : dados?.total,
    opcoesDetalhe: opcoesDetalheReserva,
  });

  const comFiltro = temFiltroListagem(estado);
  const opcoesSituacao = SITUACOES_RESERVA.map((situacao: SituacaoReserva) => ({
    valor: situacao,
    rotulo: ROTULO_STATUS_RESERVA[situacao],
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
        rotuloCodigo={MENSAGEM_COMPRAS_CODIGO_RESERVA}
        aceitaPrefixoCodigo
        aoAbrirCodigo={(id) => void lista.abrirPorNumero(id)}
        comFiltro={comFiltro}
        aoLimparFiltros={lista.limparFiltros}
        erroCodigo={lista.erroCodigo}
        abrindoCodigo={lista.abrindoCodigo}
        slotCodigo={slotCodigo}
      />

      <CartaoListaComGaveta
        dados={dados}
        item="reserva"
        buscando={consulta.isFetching}
        aoMudarPagina={lista.mudarPagina}
        erro={
          consulta.isError
            ? {
                titulo: MENSAGEM_COMPRAS_ERRO_RESERVAS,
                mensagem: obterMensagemErro(consulta.error),
                aoTentarNovamente: () => void consulta.refetch(),
                tentando: consulta.isFetching,
              }
            : undefined
        }
        tabela={
          <TabelaReservas
            itens={dados?.itens ?? []}
            carregando={consulta.isPending}
            hrefGaveta={(id) => `?${montarBuscaListagem(busca, { [PARAMETRO_RESERVA]: String(id) }).toString()}`}
            aoAbrir={lista.abrirGaveta}
            vazio={
              <EstadoVazio titulo={comFiltro ? MENSAGEM_COMPRAS_VAZIO_RESERVAS_COM_FILTRO : MENSAGEM_COMPRAS_VAZIO_RESERVAS} />
            }
          />
        }
      />

      {estado.idGaveta !== null && (
        <GavetaReserva consulta={detalhe} refGatilho={lista.refGatilho} aoFechar={lista.fecharGaveta} />
      )}
    </div>
  );
}
