import { useOutletContext, useSearchParams } from 'react-router-dom';
import { EstadoVazio, Select } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  MENSAGEM_COMPRAS_CODIGO_VENDA,
  MENSAGEM_COMPRAS_ERRO_VENDAS,
  MENSAGEM_COMPRAS_FILTRO_ESTAGIO,
  MENSAGEM_COMPRAS_FILTRO_ESTAGIO_TODOS,
  MENSAGEM_COMPRAS_FILTRO_FORMA,
  MENSAGEM_COMPRAS_FILTRO_FORMA_TODAS,
  MENSAGEM_COMPRAS_MENU_VENDAS,
  MENSAGEM_COMPRAS_VAZIO_VENDAS,
  MENSAGEM_COMPRAS_VAZIO_VENDAS_COM_FILTRO,
  ROTULO_COMPRAS_ESTAGIO_VENDA,
  ROTULO_COMPRAS_FORMA_VENDA,
} from '@/lib/mensagens';
import { useLocadorasOpcoesPlataforma } from '@/features/plataforma/compartilhado/hooks/useLocadorasOpcoesPlataforma';
import type { ContextoAbasPlataforma } from '@/features/plataforma/compartilhado/LayoutAbasPlataforma';
import { CartaoListaComGaveta } from '@/features/plataforma/compartilhado/CartaoListaComGaveta';
import { useListaComGaveta } from '@/features/plataforma/compartilhado/useListaComGaveta';
import {
  PARAMETRO_ATE,
  PARAMETRO_DE,
  PARAMETRO_LOCADORA,
  montarBuscaListagem,
} from '@/features/plataforma/compartilhado/parametrosListagem';
import type { EstagioDocumentacaoVenda, FormaPagamentoVenda } from '@/types/plataformaCompras';
import { FiltrosCompras } from '@/features/plataforma/compartilhado/FiltrosCompras';
import { GavetaVenda } from '../componentes/GavetaVenda';
import { TabelaVendas } from '../componentes/TabelaVendas';
import { useVendasPlataforma, opcoesDetalheVenda, useVendaPlataforma } from '../hooks/useVendasPlataforma';
import {
  ESTAGIOS_VENDA,
  FORMAS_VENDA,
  PARAMETRO_ESTAGIO,
  PARAMETRO_FORMA,
  PARAMETRO_VENDA,
  lerEstadoVendas,
  montarFiltroVendas,
  temFiltroVendas,
} from '../listagem/parametros';

/**
 * Vendas de seminovos de todas as locadoras (administrador geral). Filtros, página e gaveta moram no
 * endereço. Só consulta: nenhum botão de ação. Abre pelo número (sem prefixo). O foco segue a regra da lista de aluguéis.
 */
export default function VendasPlataformaPagina() {
  useTituloDocumento(MENSAGEM_COMPRAS_MENU_VENDAS);
  const { refTitulo, refFocoAba, slotCodigo } = useOutletContext<ContextoAbasPlataforma>();
  const [busca, definirBusca] = useSearchParams();
  const estado = lerEstadoVendas(busca);
  const filtro = montarFiltroVendas(estado);

  const consulta = useVendasPlataforma(filtro);
  const dados = consulta.data;
  const detalhe = useVendaPlataforma(estado.idGaveta);
  const opcoesLocadora = useLocadorasOpcoesPlataforma();
  const lista = useListaComGaveta({
    refTitulo,
    refFocoAba,
    definirBusca,
    idGaveta: estado.idGaveta,
    parametroGaveta: PARAMETRO_VENDA,
    buscando: consulta.isFetching,
    temDados: dados !== undefined,
    pagina: estado.pagina,
    busca,
    total: consulta.isPlaceholderData ? undefined : dados?.total,
    opcoesDetalhe: opcoesDetalheVenda,
  });

  const comFiltro = temFiltroVendas(estado);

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
          <>
            {/* Ordem do protótipo `PlVendas`: Forma de pagamento e depois Estágio da documentação. */}
            <div className="w-full sm:w-56">
              <Select
                rotulo={MENSAGEM_COMPRAS_FILTRO_FORMA}
                opcoes={FORMAS_VENDA.map((valor: FormaPagamentoVenda) => ({
                  valor,
                  rotulo: ROTULO_COMPRAS_FORMA_VENDA[valor],
                }))}
                opcaoVazia={MENSAGEM_COMPRAS_FILTRO_FORMA_TODAS}
                value={estado.forma ?? ''}
                onChange={(evento) =>
                  lista.alterarFiltro({ [PARAMETRO_FORMA]: evento.target.value === '' ? undefined : evento.target.value })
                }
              />
            </div>
            <div className="w-full sm:w-56">
              <Select
                rotulo={MENSAGEM_COMPRAS_FILTRO_ESTAGIO}
                opcoes={ESTAGIOS_VENDA.map((valor: EstagioDocumentacaoVenda) => ({
                  valor,
                  rotulo: ROTULO_COMPRAS_ESTAGIO_VENDA[valor],
                }))}
                opcaoVazia={MENSAGEM_COMPRAS_FILTRO_ESTAGIO_TODOS}
                value={estado.estagio ?? ''}
                onChange={(evento) =>
                  lista.alterarFiltro({ [PARAMETRO_ESTAGIO]: evento.target.value === '' ? undefined : evento.target.value })
                }
              />
            </div>
          </>
        }
        periodo={dados === undefined ? undefined : { de: dados.de, ate: dados.ate }}
        aoAplicarPeriodo={(periodo) => lista.alterarFiltro({ [PARAMETRO_DE]: periodo.de, [PARAMETRO_ATE]: periodo.ate })}
        rotuloCodigo={MENSAGEM_COMPRAS_CODIGO_VENDA}
        aoAbrirCodigo={(id) => void lista.abrirPorNumero(id)}
        comFiltro={comFiltro}
        aoLimparFiltros={lista.limparFiltros}
        erroCodigo={lista.erroCodigo}
        abrindoCodigo={lista.abrindoCodigo}
        slotCodigo={slotCodigo}
      />

      <CartaoListaComGaveta
        dados={dados}
        item="venda"
        buscando={consulta.isFetching}
        aoMudarPagina={lista.mudarPagina}
        erro={
          consulta.isError
            ? {
                titulo: MENSAGEM_COMPRAS_ERRO_VENDAS,
                mensagem: obterMensagemErro(consulta.error),
                aoTentarNovamente: () => void consulta.refetch(),
                tentando: consulta.isFetching,
              }
            : undefined
        }
        tabela={
          <TabelaVendas
            itens={dados?.itens ?? []}
            carregando={consulta.isPending}
            hrefGaveta={(id) => `?${montarBuscaListagem(busca, { [PARAMETRO_VENDA]: String(id) }).toString()}`}
            aoAbrir={lista.abrirGaveta}
            vazio={<EstadoVazio titulo={comFiltro ? MENSAGEM_COMPRAS_VAZIO_VENDAS_COM_FILTRO : MENSAGEM_COMPRAS_VAZIO_VENDAS} />}
          />
        }
      />

      {estado.idGaveta !== null && (
        <GavetaVenda consulta={detalhe} refGatilho={lista.refGatilho} aoFechar={lista.fecharGaveta} />
      )}
    </div>
  );
}
