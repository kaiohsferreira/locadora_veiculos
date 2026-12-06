import { useId, useState } from 'react';
import { Botao, EstadoErro, EstadoVazio, Esqueleto, Paginacao } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { AvisoFotoCapaFrota } from '@/features/frota/componentes/AvisoFotoCapaFrota';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { obterMensagemErro } from '@/lib/erros';
import { aoFalharFotoCapa, criarControleNovaConsultaFoto, primeiraMensagemErroFotoCapa } from '@/lib/fotosVeiculo';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_MANUTENCAO_ERRO_LISTA,
  MENSAGEM_MANUTENCAO_LIMPAR_FILTROS,
  MENSAGEM_MANUTENCAO_LISTA_VAZIA,
  mensagemManutencaoRodapeItens,
} from '@/lib/mensagens';
import {
  MENSAGEM_CUSTO_DESCRICAO,
  MENSAGEM_CUSTO_ROTULO_MODULO,
  MENSAGEM_CUSTO_TABELA_DESCRICAO,
  MENSAGEM_CUSTO_TABELA_TITULO,
  MENSAGEM_CUSTO_TITULO,
  mensagemCustoOrdensNoTotal,
  mensagemCustoPeriodo,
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
import { ComposicaoReceita } from '@/features/manutencao/custo-resultado/ComposicaoReceita';
import { FiltrosOrdensResultado } from '@/features/manutencao/custo-resultado/FiltrosOrdensResultado';
import { SeletorPeriodo } from '@/features/manutencao/custo-resultado/SeletorPeriodo';
import { valorOuAusente } from '@/features/manutencao/custo-resultado/regrasCustoResultado';
import { TabelaOrdensResultado } from '@/features/manutencao/custo-resultado/TabelaOrdensResultado';
import { podeAcionarManutencao } from '@/features/manutencao/permissoes';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';

/**
 * P8-FE-02 · Custo de manutenção e resultado da frota (tela 10, desenho 10_back_office_financeiro_e_manuten_o). O período
 * controla só os cartões e a composição; a tabela de ordens é da frota inteira (a lista não tem filtro de data). Cada
 * bloco tem o seu estado: carregando, erro com nova tentativa, vazio. Uma falha de atualização não apaga os números.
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
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          {/* O período vem do servidor (deStr e ateStr), no lugar da "Competência" do desenho. */}
          {/* Abaixo de xl, selo e período empilhados e sem ponto; a partir de xl, na mesma linha, com o ponto. */}
          <div className="flex flex-col items-start gap-2 xl:flex-row xl:items-center">
            <span className="text-micro font-bold uppercase tracking-wider text-frota-oficina">{MENSAGEM_CUSTO_ROTULO_MODULO}</span>
            <span aria-hidden="true" className="hidden h-1.5 w-1.5 rounded-full bg-contorno-suave xl:block" />
            {dados !== undefined ? (
              <span className="whitespace-nowrap text-dado-tabular font-medium text-texto-apoio">
                {mensagemCustoPeriodo(valorOuAusente(dados.deStr), valorOuAusente(dados.ateStr))}
              </span>
            ) : resultado.isPending ? (
              <Esqueleto className="h-4 w-48" />
            ) : null}
          </div>
          <h1 className="text-titulo-hero font-bold tracking-tight text-texto-desenho">{MENSAGEM_CUSTO_TITULO}</h1>
          <p className="max-w-3xl text-corpo-denso text-texto-apoio">{MENSAGEM_CUSTO_DESCRICAO}</p>
        </div>
        {seletorPronto ? (
          <SeletorPeriodo
            key={periodoInicial === undefined ? 'sem-periodo-inicial' : 'com-periodo-inicial'}
            inicial={periodoInicial}
            aoAplicar={setPeriodo}
          />
        ) : (
          <Esqueleto className="h-12 w-96 max-w-full rounded-sm" />
        )}
      </header>

      <CartoesCustoResultado
        dados={dados}
        mensagemErro={erroCartoes}
        atualizacaoFalhou={atualizacaoFalhou}
        tentando={resultado.isFetching}
        aoTentarNovamente={() => void resultado.refetch()}
      />

      <section aria-labelledby={idTabela} className="flex flex-col gap-4 rounded-cartao bg-branco p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={idTabela} className="text-titulo-md font-bold text-texto-desenho">
                {MENSAGEM_CUSTO_TABELA_TITULO}
              </h2>
              {dadosTabela !== undefined && (
                <span className="rounded-full bg-steel-suave px-2 py-0.5 text-dado-tabular font-semibold text-texto-apoio">
                  {mensagemCustoOrdensNoTotal(dadosTabela.total, formatarNumero(dadosTabela.total))}
                </span>
              )}
            </div>
            <p className="text-apoio text-texto-apoio">{MENSAGEM_CUSTO_TABELA_DESCRICAO}</p>
          </div>
          <FiltrosOrdensResultado
            busca={estado.busca}
            aoMudarBusca={(busca) => mudar({ tipo: 'busca', busca })}
            tipo={estado.tipo}
            aoMudarTipo={(valor) => mudar({ tipo: 'tipo', valor })}
            contagens={contagens}
            filtroLocadora={consulta.ativo ? <FiltroLocadoraConsulta consulta={consulta} variante="frota" /> : undefined}
          />
        </div>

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
                      <Botao variante="contorno" onClick={() => mudar({ tipo: 'limpar' })}>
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
                variante="frota"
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

      {dados?.valoresVisiveis === true && <ComposicaoReceita dados={dados} />}

      {encerrando !== null && <ModalEncerrarOrdem ordem={encerrando} aoFechar={() => setEncerrando(null)} />}
    </div>
  );
}
