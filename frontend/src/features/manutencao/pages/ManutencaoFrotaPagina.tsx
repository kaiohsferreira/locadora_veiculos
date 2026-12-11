import { useId, useState } from 'react';
import { Botao, EstadoErro, EstadoVazio } from '@/components/ui';
import { ConteudoBackOffice } from '@/components/backoffice';
import { useDebounce } from '@/hooks/useDebounce';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { AvisoFotoCapaFrota } from '@/features/frota/componentes/AvisoFotoCapaFrota';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { obterMensagemErro } from '@/lib/erros';
import { aoFalharFotoCapa, criarControleNovaConsultaFoto, primeiraMensagemErroFotoCapa } from '@/lib/fotosVeiculo';
import {
  MENSAGEM_MANUTENCAO_ERRO_LISTA,
  MENSAGEM_MANUTENCAO_HISTORICO_DESCRICAO,
  MENSAGEM_MANUTENCAO_HISTORICO_TITULO,
  MENSAGEM_MANUTENCAO_LIMPAR_FILTROS,
  MENSAGEM_MANUTENCAO_LISTA_VAZIA,
  MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO,
  MENSAGEM_MANUTENCAO_TITULO,
} from '@/lib/mensagens';
import type { TipoManutencao } from '@/types/enums';
import type { ManutencaoListaRetorno } from '@/types/manutencao';
import { CabecalhoManutencao } from '@/features/manutencao/componentes/CabecalhoManutencao';
import { BarraFiltrosManutencao } from '@/features/manutencao/componentes/BarraFiltrosManutencao';
import { FaixaMetricasManutencao } from '@/features/manutencao/componentes/FaixaMetricasManutencao';
import { ListaAlertasRevisao } from '@/features/manutencao/componentes/ListaAlertasRevisao';
import { ModalAbrirOrdem } from '@/features/manutencao/componentes/ModalAbrirOrdem';
import { ModalEncerrarOrdem } from '@/features/manutencao/componentes/ModalEncerrarOrdem';
import { RodapeOrdensManutencao } from '@/features/manutencao/componentes/RodapeOrdensManutencao';
import { TabelaOrdensManutencao } from '@/features/manutencao/componentes/TabelaOrdensManutencao';
import {
  ATRASO_BUSCA_MANUTENCAO_MS,
  ESTADO_FILTROS_MANUTENCAO_INICIAL,
  alterarFiltrosManutencao,
  montarFiltroManutencao,
  temFiltroManutencaoAplicado,
  type EstadoFiltrosManutencao,
  type MudancaFiltrosManutencao,
} from '@/features/manutencao/listagem/filtrosManutencao';
import {
  useAlertasRevisao,
  useListarManutencoes,
  useResumoManutencao,
} from '@/features/manutencao/hooks/useConsultasManutencao';
import { podeAcionarManutencao } from '@/features/manutencao/permissoes';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';

/**
 * P8-FE-01 · Manutenção da frota (tela 14, protótipo BoManutencao.html). Cabeçalho com Abrir ordem, o bloco de veículos
 * próximos da revisão (tabela com a barra do ciclo), o histórico com o resumo, os filtros, a tabela paginada e os modais
 * de abrir e de encerrar. Cada bloco tem o seu próprio estado de carregando, vazio e erro; um erro num bloco não derruba
 * os outros.
 */
export default function ManutencaoFrotaPagina() {
  useTituloDocumento(MENSAGEM_MANUTENCAO_TITULO);
  const idHistorico = useId();
  const [estado, setEstado] = useState<EstadoFiltrosManutencao>(ESTADO_FILTROS_MANUTENCAO_INICIAL);
  /** A busca só chega à consulta depois da pausa de digitação. */
  const buscaAplicada = useDebounce(estado.busca, ATRASO_BUSCA_MANUTENCAO_MS);
  const filtro = montarFiltroManutencao(estado, buscaAplicada);
  // Equipe da plataforma: filtro de locadora (null = todas) e só consulta. Para as locadoras, nada disto muda.
  const consulta = useConsultaPlataforma(() =>
    setEstado((anterior) => alterarFiltrosManutencao(anterior, { tipo: 'pagina', pagina: 1 })),
  );
  const idLocadora = consulta.ativo ? consulta.idLocadora : undefined;
  const permissoes = usePermissoes();
  const somenteConsulta = !podeAcionarManutencao(permissoes);
  const lista = useListarManutencoes(filtro, idLocadora);
  const alertas = useAlertasRevisao(idLocadora);
  const resumo = useResumoManutencao(idLocadora);
  /** Modal aberto: veículo pré-escolhido (ou nulo) para abrir uma ordem; ordem escolhida para encerrar. */
  const [abrindoPara, setAbrindoPara] = useState<{ idVeiculo: number | null; tipoInicial?: TipoManutencao } | null>(null);
  const [encerrando, setEncerrando] = useState<ManutencaoListaRetorno | null>(null);
  /** Uma nova consulta por visita quando uma capa falha (ver `aoFalharFotoCapa`), uma para cada bloco. */
  const [controleFotoAlertas] = useState(criarControleNovaConsultaFoto);
  const [controleFotoLista] = useState(criarControleNovaConsultaFoto);

  const dadosLista = lista.data;
  const listaComErro = lista.isError && dadosLista === undefined;
  const alertasErro = alertas.isError && alertas.data === undefined ? obterMensagemErro(alertas.error) : null;
  const resumoErro = resumo.isError && resumo.data === undefined;
  const filtroAplicado = temFiltroManutencaoAplicado(estado);
  const erroCapaLista = primeiraMensagemErroFotoCapa(dadosLista?.itens ?? []);

  function mudar(mudanca: MudancaFiltrosManutencao) {
    setEstado((anterior) => alterarFiltrosManutencao(anterior, mudanca));
  }

  function atualizar() {
    void lista.refetch();
    void alertas.refetch();
    void resumo.refetch();
  }

  return (
    <ConteudoBackOffice>
      <CabecalhoManutencao aoAbrirOrdem={() => setAbrindoPara({ idVeiculo: null })} somenteConsulta={somenteConsulta} />

      <ListaAlertasRevisao
        carregando={alertas.isPending}
        mensagemErro={alertasErro}
        tentando={alertas.isFetching}
        alertas={alertas.data}
        aoTentarNovamente={() => void alertas.refetch()}
        aoAbrirOrdem={(idVeiculo, tipoInicial) => setAbrindoPara({ idVeiculo, tipoInicial })}
        aoVerHistorico={(idVeiculo) => mudar({ tipo: 'veiculo', idVeiculo })}
        aoFalharFotoCapa={() => aoFalharFotoCapa(controleFotoAlertas, () => void alertas.refetch())}
        somenteConsulta={somenteConsulta}
        mostrarLocadora={consulta.ativo}
        opcoesLocadoras={consulta.opcoes.data?.itens}
      />

      <section aria-labelledby={idHistorico} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 border-b border-preto pb-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-1">
            <h2 id={idHistorico} className="text-titulo-secao text-preto">
              {MENSAGEM_MANUTENCAO_HISTORICO_TITULO}
            </h2>
            <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_MANUTENCAO_HISTORICO_DESCRICAO}</p>
          </div>
          <FaixaMetricasManutencao
            carregando={resumo.isPending}
            erro={resumoErro}
            tentando={resumo.isFetching}
            resumo={resumo.data}
            aoTentarNovamente={() => void resumo.refetch()}
          />
        </div>

        <BarraFiltrosManutencao
          busca={estado.busca}
          aoMudarBusca={(busca) => mudar({ tipo: 'busca', busca })}
          tipo={estado.tipo}
          aoMudarTipo={(valor) => mudar({ tipo: 'tipo', valor })}
          situacao={estado.situacao}
          aoMudarSituacao={(valor) => mudar({ tipo: 'situacao', valor })}
          podeLimpar={filtroAplicado}
          aoLimpar={() => mudar({ tipo: 'limpar' })}
          aoAtualizar={atualizar}
          atualizando={lista.isFetching || alertas.isFetching || resumo.isFetching}
          filtroLocadora={consulta.ativo ? <FiltroLocadoraConsulta consulta={consulta} variante="padrao" /> : undefined}
        />

        <div className="flex flex-col">
          {listaComErro ? (
            <EstadoErro
              titulo={MENSAGEM_MANUTENCAO_ERRO_LISTA}
              mensagem={obterMensagemErro(lista.error)}
              aoTentarNovamente={() => void lista.refetch()}
              tentando={lista.isFetching}
              rotuloTentarNovamente={MENSAGEM_MANUTENCAO_TENTAR_DE_NOVO}
            />
          ) : (
            <>
              {erroCapaLista !== null && <AvisoFotoCapaFrota mensagem={erroCapaLista} />}
              <TabelaOrdensManutencao
                itens={dadosLista?.itens ?? []}
                carregando={lista.isPending}
                aoFalharFotoCapa={() => aoFalharFotoCapa(controleFotoLista, () => void lista.refetch())}
                aoEncerrar={setEncerrando}
                somenteConsulta={somenteConsulta}
                mostrarLocadora={consulta.ativo}
                opcoesLocadoras={consulta.opcoes.data?.itens}
                vazio={
                  filtroAplicado ? (
                    <EstadoVazio
                      titulo={MENSAGEM_MANUTENCAO_LISTA_VAZIA}
                      acao={
                        <Botao variante="secundario" onClick={() => mudar({ tipo: 'limpar' })}>
                          {MENSAGEM_MANUTENCAO_LIMPAR_FILTROS}
                        </Botao>
                      }
                    />
                  ) : (
                    <EstadoVazio titulo={MENSAGEM_MANUTENCAO_LISTA_VAZIA} />
                  )
                }
              />
              {dadosLista !== undefined && (
                <RodapeOrdensManutencao
                  pagina={estado.pagina}
                  tamanhoPagina={estado.tamanhoPagina}
                  total={dadosLista.total}
                  desabilitada={lista.isFetching}
                  aoMudarPagina={(pagina) => mudar({ tipo: 'pagina', pagina })}
                  aoMudarLinhas={(tamanhoPagina) => mudar({ tipo: 'linhas', tamanhoPagina })}
                />
              )}
            </>
          )}
        </div>
      </section>

      {abrindoPara !== null && (
        <ModalAbrirOrdem
          idVeiculoInicial={abrindoPara.idVeiculo}
          tipoInicial={abrindoPara.tipoInicial}
          aoFechar={() => setAbrindoPara(null)}
        />
      )}
      {encerrando !== null && <ModalEncerrarOrdem ordem={encerrando} aoFechar={() => setEncerrando(null)} />}
    </ConteudoBackOffice>
  );
}
