import { useId, useState } from 'react';
import { Botao, EstadoErro, EstadoVazio, Esqueleto, LinkAcao, Paginacao } from '@/components/ui';
import { ConteudoBackOffice, CabecalhoPaginaBackOffice } from '@/components/backoffice';
import { useDebounce } from '@/hooks/useDebounce';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { AvisoFotoCapaFrota } from '@/features/frota/componentes/AvisoFotoCapaFrota';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { obterMensagemErro } from '@/lib/erros';
import { aoFalharFotoCapa, criarControleNovaConsultaFoto, primeiraMensagemErroFotoCapa } from '@/lib/fotosVeiculo';
import { formatarNumero } from '@/lib/formatters';
import { CAMINHOS } from '@/routes/caminhos';
import {
  MENSAGEM_MANUTENCAO_ERRO_LISTA,
  MENSAGEM_MANUTENCAO_LIMPAR_FILTROS,
  MENSAGEM_MANUTENCAO_LISTA_VAZIA,
  mensagemManutencaoRodapeItens,
} from '@/lib/mensagens';
import {
  MENSAGEM_CUSTO_DESCRICAO,
  MENSAGEM_CUSTO_LINK_TELA_14_LISTA,
  MENSAGEM_CUSTO_TABELA_DESCRICAO,
  MENSAGEM_CUSTO_TABELA_TITULO,
  MENSAGEM_CUSTO_TITULO,
  mensagemCustoOrdensNoTotal,
} from '@/lib/mensagensCustoResultadoFrota';
import type { PeriodoCustoResultado } from '@/types/custoResultadoFrota';
import type { ManutencaoListaRetorno } from '@/types/manutencao';
import { ModalEncerrarOrdem } from '@/features/manutencao/componentes/ModalEncerrarOrdem';
import { useListarManutencoes } from '@/features/manutencao/hooks/useConsultasManutencao';
import { useCustoResultadoFrota } from '@/features/manutencao/hooks/useCustoResultadoFrota';
import { useContagemOrdensPorTipo } from '@/features/manutencao/hooks/useContagemOrdensPorTipo';
import {
  ATRASO_BUSCA_MANUTENCAO_MS,
  ESTADO_FILTROS_MANUTENCAO_INICIAL,
  alterarFiltrosManutencao,
  montarFiltroManutencao,
  temFiltroManutencaoAplicado,
  type EstadoFiltrosManutencao,
  type MudancaFiltrosManutencao,
} from '@/features/manutencao/listagem/filtrosManutencao';
import { CartoesCustoResultado } from '@/features/manutencao/custo-resultado/CartoesCustoResultado';
import { FiltrosOrdensResultado } from '@/features/manutencao/custo-resultado/FiltrosOrdensResultado';
import { IndicadoresCustoResultado } from '@/features/manutencao/custo-resultado/IndicadoresCustoResultado';
import { SeletorPeriodo } from '@/features/manutencao/custo-resultado/SeletorPeriodo';
import { TabelaOrdensResultado } from '@/features/manutencao/custo-resultado/TabelaOrdensResultado';
import { podeAcionarManutencao } from '@/features/manutencao/permissoes';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';

/**
 * P8-FE-02 · Financeiro e manutenção (tela 10, protótipo BoCustos.html). Cabeçalho com o período à direita; à esquerda o
 * resultado do período (livro e frases) e a composição da receita; à direita o painel de veículos parados e os números
 * de ticket e duração. Embaixo, a tabela de ordens, que é da frota inteira. Cada bloco tem o seu estado: carregando, erro
 * com nova tentativa, vazio. Uma falha de atualização não apaga os números.
 */
export default function CustoResultadoFrotaPagina() {
  useTituloDocumento(MENSAGEM_CUSTO_TITULO);
  const idTabela = useId();

  // Período: nasce vazio (o servidor escolhe o padrão). A primeira resposta dá o período inicial para os campos.
  const [periodo, setPeriodo] = useState<PeriodoCustoResultado | undefined>(undefined);
  const [periodoInicial, setPeriodoInicial] = useState<PeriodoCustoResultado | undefined>(undefined);
  // Tabela: busca, tipo e página. Reaproveita o estado da tela 14 (a situação e o veículo ficam sempre vazios aqui).
  const [estado, setEstado] = useState<EstadoFiltrosManutencao>(ESTADO_FILTROS_MANUTENCAO_INICIAL);
  // Equipe da plataforma: a locadora (null = todas) vale para os cartões e para a tabela; trocar volta à página 1.
  // Só consulta: as ações somem. Para as locadoras, nada disto muda.
  const consulta = useConsultaPlataforma(() =>
    setEstado((anterior) => alterarFiltrosManutencao(anterior, { tipo: 'pagina', pagina: 1 })),
  );
  const idLocadora = consulta.ativo ? consulta.idLocadora : undefined;
  const permissoes = usePermissoes();
  const somenteConsulta = !podeAcionarManutencao(permissoes);
  const resultado = useCustoResultadoFrota(periodo, idLocadora);
  const dados = resultado.data;
  if (periodoInicial === undefined && periodo === undefined && dados !== undefined) {
    setPeriodoInicial({ de: dados.de, ate: dados.ate });
  }
  const seletorPronto = periodo !== undefined || !resultado.isPending;
  const erroCartoes = resultado.isError && dados === undefined ? obterMensagemErro(resultado.error) : null;
  const atualizacaoFalhou = resultado.isError && dados !== undefined;

  const buscaAplicada = useDebounce(estado.busca, ATRASO_BUSCA_MANUTENCAO_MS);
  const filtro = montarFiltroManutencao(estado, buscaAplicada);
  const tabela = useListarManutencoes(filtro, idLocadora);
  // Números dos filtros: contagens por tipo com a mesma busca, sem depender do filtro escolhido nem da página.
  const contagens = useContagemOrdensPorTipo(buscaAplicada, idLocadora);
  const [controleFotoLista] = useState(criarControleNovaConsultaFoto);
  // Ordem aberta cujo modal de encerrar está aberto (nulo quando fechado), como na tela 14.
  const [encerrando, setEncerrando] = useState<ManutencaoListaRetorno | null>(null);
  const dadosTabela = tabela.data;
  const tabelaComErro = tabela.isError && dadosTabela === undefined;
  const erroCapaLista = primeiraMensagemErroFotoCapa(dadosTabela?.itens ?? []);
  const filtroAplicado = temFiltroManutencaoAplicado(estado);

  function mudar(mudanca: MudancaFiltrosManutencao) {
    setEstado((anterior) => alterarFiltrosManutencao(anterior, mudanca));
  }

  return (
    <ConteudoBackOffice>
      <CabecalhoPaginaBackOffice
        titulo={MENSAGEM_CUSTO_TITULO}
        descricao={MENSAGEM_CUSTO_DESCRICAO}
        acoes={
          seletorPronto ? (
            <SeletorPeriodo
              key={periodoInicial === undefined ? 'sem-periodo-inicial' : 'com-periodo-inicial'}
              inicial={periodoInicial}
              aoAplicar={setPeriodo}
            />
          ) : (
            <Esqueleto className="h-12 w-96 max-w-full" />
          )
        }
      />

      <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <CartoesCustoResultado
          dados={dados}
          mensagemErro={erroCartoes}
          atualizacaoFalhou={atualizacaoFalhou}
          tentando={resultado.isFetching}
          aoTentarNovamente={() => void resultado.refetch()}
        />
        <IndicadoresCustoResultado dados={dados} />
      </div>

      <section aria-labelledby={idTabela} className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-3 border-b border-preto pb-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id={idTabela} className="text-titulo-secao text-preto">
                {MENSAGEM_CUSTO_TABELA_TITULO}
              </h2>
              {dadosTabela !== undefined && (
                <span className="text-corpo-denso text-texto-secundario">
                  {mensagemCustoOrdensNoTotal(dadosTabela.total, formatarNumero(dadosTabela.total))}
                </span>
              )}
            </div>
            <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_CUSTO_TABELA_DESCRICAO}</p>
          </div>
          <LinkAcao to={CAMINHOS.manutencao}>{MENSAGEM_CUSTO_LINK_TELA_14_LISTA}</LinkAcao>
        </div>

        <FiltrosOrdensResultado
          busca={estado.busca}
          aoMudarBusca={(busca) => mudar({ tipo: 'busca', busca })}
          tipo={estado.tipo}
          aoMudarTipo={(valor) => mudar({ tipo: 'tipo', valor })}
          contagens={contagens}
          filtroLocadora={consulta.ativo ? <FiltroLocadoraConsulta consulta={consulta} variante="padrao" /> : undefined}
        />

        {tabelaComErro ? (
          <EstadoErro
            titulo={MENSAGEM_MANUTENCAO_ERRO_LISTA}
            mensagem={obterMensagemErro(tabela.error)}
            aoTentarNovamente={() => void tabela.refetch()}
            tentando={tabela.isFetching}
          />
        ) : (
          <>
            {erroCapaLista !== null && <AvisoFotoCapaFrota mensagem={erroCapaLista} />}
            <TabelaOrdensResultado
              itens={dadosTabela?.itens ?? []}
              carregando={tabela.isPending}
              aoFalharFotoCapa={() => aoFalharFotoCapa(controleFotoLista, () => void tabela.refetch())}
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
            {dadosTabela !== undefined && (
              <Paginacao
                pagina={estado.pagina}
                tamanhoPagina={estado.tamanhoPagina}
                total={dadosTabela.total}
                desabilitada={tabela.isFetching}
                aoMudarPagina={(pagina) => mudar({ tipo: 'pagina', pagina })}
                rotuloItens={mensagemManutencaoRodapeItens(dadosTabela.total)}
              />
            )}
          </>
        )}
      </section>

      {encerrando !== null && <ModalEncerrarOrdem ordem={encerrando} aoFechar={() => setEncerrando(null)} />}
    </ConteudoBackOffice>
  );
}
