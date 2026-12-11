import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Esqueleto, EstadoErro, EstadoVazio, Paginacao } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { formatarData } from '@/lib/formatters';
import { MENSAGENS_BUSCA as texto } from '@/lib/mensagensBusca';
import { useAoFalharFotoCapa } from '@/features/area-cliente/hooks/useAoFalharFotoCapa';
import { AvisoFotosReservas } from '@/features/area-cliente/reservas/componentes/AvisoFotosReservas';
import { ultimaPagina } from '@/features/area-cliente/reservas/parametrosReservas';
import { CamposPeriodoBusca } from '../busca/CamposPeriodoBusca';
import { FiltrosDisponibilidade } from '../busca/FiltrosDisponibilidade';
import { LinhaVeiculo } from '../busca/LinhaVeiculo';
import {
  avaliarPeriodo, BUSCA_VAZIA, camposMudadosNaBusca, decidirAplicacaoFiltros, errosBuscaDaApi, errosDoPeriodoDaUrl, hojeLocal,
  limparErrosAoEditar, lerBuscaDaUrl, lerLocal, montarFiltroBusca, montarParametrosBusca, validarBusca,
  type ErrosBusca, type FiltrosLateral, type RascunhoBusca,
} from '../busca/parametrosBusca';
import { useVeiculosDisponiveis } from '../hooks/useVeiculosDisponiveis';

interface ResultadosBuscaProps {
  aplicados: RascunhoBusca;
  pagina: number;
  definirParametros: (parametros: URLSearchParams, opcoes?: { replace?: boolean }) => void;
}

function ResultadosCarregando() {
  return (
    <div aria-busy="true" className="space-y-6">
      <output className="block text-corpo-denso text-texto-secundario">{texto.carregandoVeiculos}</output>
      {/* Mesma grade e mesmo cartão da lista pronta (LinhaVeiculo): a página não pula quando os cartões chegam. */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-6" aria-hidden="true">
        {Array.from({ length: 3 }, (_, indice) => (
          <div key={indice} className="flex flex-col overflow-hidden rounded-painel border border-linha bg-branco">
            <Esqueleto className="aspect-[4/3] w-full rounded-none" />
            <div className="flex flex-1 flex-col gap-4 p-5">
              <Esqueleto className="h-6 w-2/3" />
              <Esqueleto className="h-8 w-1/2" />
              <Esqueleto className="h-16 w-full" />
              <Esqueleto className="mt-auto h-12 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** P3-FE-02 · Resultados públicos da pesquisa de veículos. */
export default function ResultadosBuscaPagina() {
  const [parametros, definirParametros] = useSearchParams();
  const { rascunho, pagina } = lerBuscaDaUrl(parametros);
  // Sem chave: a tela não remonta ao aplicar um filtro, então o foco e a edição dos campos ficam como estão.
  return <ResultadosBusca aplicados={rascunho} pagina={pagina} definirParametros={definirParametros} />;
}

function ResultadosBusca({ aplicados, pagina, definirParametros }: ResultadosBuscaProps) {
  useTituloDocumento(texto.tituloResultados);
  const hoje = hojeLocal();
  const [rascunho, definirRascunho] = useState(aplicados);
  const [tentouBuscar, definirTentouBuscar] = useState(false);
  const [errosFiltros, definirErrosFiltros] = useState<ErrosBusca>({});
  const anteriorAplicado = useRef(aplicados);
  // Só os campos cujo valor aplicado mudou (filtro aplicado ou voltar no histórico) voltam para o rascunho.
  useEffect(() => {
    const mudados = camposMudadosNaBusca(anteriorAplicado.current, aplicados);
    anteriorAplicado.current = aplicados;
    if (Object.keys(mudados).length > 0) definirRascunho((atual) => ({ ...atual, ...mudados }));
  }, [aplicados]);
  const periodo = avaliarPeriodo(aplicados, hoje);
  const disponibilidade = useVeiculosDisponiveis(montarFiltroBusca(aplicados, pagina), periodo.diarias > 0);
  const aoFalharFoto = useAoFalharFotoCapa(() => void disponibilidade.refetch());
  const errosApi = errosBuscaDaApi(disponibilidade.error);
  const temErroDeCampoApi = Object.values(errosApi).some(Boolean);
  const erros: ErrosBusca = {
    ...(tentouBuscar ? validarBusca(rascunho, hoje) : errosDoPeriodoDaUrl(aplicados, rascunho, hoje)),
    ...errosFiltros,
  };
  for (const campo of Object.keys(errosApi) as (keyof RascunhoBusca)[]) {
    if (rascunho[campo] === aplicados[campo]) erros[campo] ??= errosApi[campo];
  }

  function alterar(campo: keyof RascunhoBusca, valor: string) {
    definirRascunho((atual) => ({ ...atual, [campo]: valor }));
    definirErrosFiltros((atual) => limparErrosAoEditar(atual, campo));
  }

  /**
   * Aplica os filtros da lateral na hora, junto com o local e as datas digitados. Se algum deles estiver inválido, mostra
   * o erro no campo e não aplica nada. Se der certo, a página volta para a 1 e a URL troca sem criar passo no histórico.
   */
  function aplicarFiltros(alteracao: Partial<FiltrosLateral> = {}) {
    const proposta: RascunhoBusca = { ...rascunho, ...alteracao };
    const decisao = decidirAplicacaoFiltros(aplicados, proposta, hoje);
    if (decisao.tipo === 'erro') {
      definirErrosFiltros(decisao.erros);
      return false;
    }
    definirErrosFiltros({});
    definirRascunho((atual) => ({ ...atual, ...alteracao }));
    if (decisao.tipo === 'aplicar') definirParametros(decisao.parametros, { replace: decisao.substituirHistorico });
    return true;
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    definirTentouBuscar(true);
    if (Object.keys(validarBusca(rascunho, hoje)).length > 0) return;
    definirTentouBuscar(false);
    const novaBusca = montarParametrosBusca(rascunho);
    if (novaBusca.toString() === montarParametrosBusca(aplicados, pagina).toString()) {
      void disponibilidade.refetch();
      return;
    }
    definirParametros(novaBusca);
  }

  /** Limpar tudo é uma mudança de filtro: segue a mesma regra (datas digitadas válidas entram junto, sem passo no histórico). */
  function limpar() {
    aplicarFiltros({
      idCategoria: BUSCA_VAZIA.idCategoria,
      valorDiariaMin: BUSCA_VAZIA.valorDiariaMin,
      valorDiariaMax: BUSCA_VAZIA.valorDiariaMax,
    });
  }

  const local = lerLocal(aplicados.local);
  const itens = disponibilidade.data?.itens ?? [];
  const total = disponibilidade.data?.total;
  const avisoFoto = itens.find((veiculo) => veiculo.erroFotoCapa)?.erroFotoCapa;
  const consulta = montarParametrosBusca(aplicados, pagina).toString();

  // Página além da última (ex.: link antigo ou resultado que diminuiu): mostra a carregar e volta para a última existente.
  const ultima = disponibilidade.data === undefined
    ? undefined
    : ultimaPagina(disponibilidade.data.total, disponibilidade.data.tamanhoPagina);
  const alemDaUltima = ultima !== undefined && pagina > ultima;
  useEffect(() => {
    if (ultima === undefined || !alemDaUltima) return;
    definirParametros(montarParametrosBusca(aplicados, ultima), { replace: true });
  }, [alemDaUltima, ultima, aplicados, definirParametros]);

  return (
    <div className="bg-branco">
      {/* Hora, câmbio, combustível, opcionais, selos, ordenação, contagem por categoria, notas e
          quantidade de agências dependem de dados ausentes no contrato. Total e diárias por veículo seguem em decisão. */}
      <form noValidate onSubmit={enviar}>
        <div className="border-b border-linha bg-cinza-medio">
          <div className="mx-auto w-full max-w-[1440px] px-[clamp(20px,5vw,72px)] py-8">
            <CamposPeriodoBusca
              rascunho={rascunho}
              hoje={hoje}
              erros={erros}
              aoAlterar={alterar}
              textoBotao={texto.buscar}
              buscando={disponibilidade.isFetching}
            />
          </div>
        </div>

        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-x-10 gap-y-8 px-[clamp(20px,5vw,72px)] py-8 lg:grid-cols-[18.75rem_minmax(0,1fr)] lg:items-start">
          <FiltrosDisponibilidade rascunho={rascunho} erros={erros} aoAlterar={alterar} aoLimpar={limpar} aoAplicar={aplicarFiltros} />
          <section aria-labelledby="titulo-resultados" className="min-w-0 space-y-6">
            <header className="flex flex-col gap-1">
              <h1 id="titulo-resultados" className="text-titulo-lista break-words text-preto">
                {total === undefined ? texto.tituloResultados : texto.quantidadeVeiculos(total)}
              </h1>
              {periodo.diarias > 0 && (
                <p className="break-words text-corpo-denso text-texto-secundario">
                  {texto.resumo(
                    local ? texto.cidadeUf(local.cidade, local.uf) : texto.qualquerCidade,
                    formatarData(aplicados.dataRetirada),
                    formatarData(aplicados.dataDevolucao),
                    texto.numeroDiarias(periodo.diarias),
                  )}
                </p>
              )}
            </header>
            {periodo.diarias === 0 ? (
              <EstadoVazio titulo={texto.semPeriodo} descricao={texto.dicaPeriodo} icone="event" />
            ) : disponibilidade.isPending || alemDaUltima ? (
              <ResultadosCarregando />
            ) : disponibilidade.isError ? (
              !temErroDeCampoApi && (
                <EstadoErro
                  titulo={texto.erroVeiculos}
                  mensagem={obterMensagemErro(disponibilidade.error)}
                  aoTentarNovamente={() => void disponibilidade.refetch()}
                  tentando={disponibilidade.isFetching}
                />
              )
            ) : (
              <>
                {avisoFoto && <AvisoFotosReservas mensagem={avisoFoto} />}
                {itens.length === 0 ? (
                  <EstadoVazio titulo={texto.semVeiculos} descricao={texto.dicaSemVeiculos} icone="directions_car" />
                ) : (
                  <ul
                    aria-labelledby="titulo-resultados"
                    className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-6"
                  >
                    {itens.map((veiculo) => (
                      <LinhaVeiculo key={veiculo.idVeiculo} veiculo={veiculo} consulta={consulta} aoFalharFoto={aoFalharFoto} />
                    ))}
                  </ul>
                )}
                {total !== undefined && total > disponibilidade.data.tamanhoPagina && (
                  <div className="max-sm:[&_nav>ul]:flex-wrap max-sm:[&_nav]:px-0 max-sm:[&_ul_button]:min-h-11 max-sm:[&_ul_button]:min-w-11">
                    <Paginacao
                      pagina={disponibilidade.data.pagina}
                      tamanhoPagina={disponibilidade.data.tamanhoPagina}
                      total={total}
                      rotuloItens={texto.veiculos}
                      aoMudarPagina={(novaPagina) => definirParametros(montarParametrosBusca(aplicados, novaPagina))}
                    />
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </form>
    </div>
  );
}
