import { useEffect, useRef, useState } from 'react';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { CarregandoPagina } from '@/components/CarregandoPagina';
import { Botao, EstadoErro, EstadoVazio, Nota, Paginacao, Select, Tabela, useAviso, type ColunaTabela } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { useCategorias } from '@/features/frota/hooks/useCategorias';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { obterMensagemErro } from '@/lib/erros';
import { formatarMoeda, formatarNumero } from '@/lib/formatters';
import { focarPainelLateral } from '@/lib/painelLateral';
import { MENSAGENS_COBRANCAS_EXTRAS as M } from '@/lib/mensagensCobrancasExtras';
import type { ConfiguracaoCobrancasExtras } from '@/types/configuracoesCobrancasExtras';
import { FormularioConfiguracaoCobrancas } from './FormularioConfiguracaoCobrancas';
import { useConfiguracaoCobrancas, useConfiguracoesCobrancas, useDesativarConfiguracaoCobrancas } from './useConfiguracoesCobrancas';

const TAMANHO_PAGINA = 10;
const ID_TITULO_PAINEL = 'titulo-painel-politica';

/**
 * Políticas de cobranças extras (redesenho v2, BoCobrancas). Lista à esquerda; à direita, o painel que mostra a
 * política escolhida para editar, a nova política ou a confirmação de desativação. A equipe da plataforma só consulta.
 * Ao abrir, cancelar ou concluir, o foco vai ao título do painel e o painel é levado para a vista.
 */
export default function ConfiguracoesCobrancasPagina() {
  useTituloDocumento(M.tituloPagina);
  const [pagina, setPagina] = useState(1);
  const [idCategoria, setIdCategoria] = useState('');
  const [edicao, setEdicao] = useState<number | 'nova' | null>(null);
  const [desativacao, setDesativacao] = useState<ConfiguracaoCobrancasExtras | null>(null);
  // A equipe da plataforma só consulta: sem criar, editar nem desativar. A lista e o filtro por categoria continuam.
  const { somenteConsulta } = usePermissoes();
  const categorias = useCategorias();
  const lista = useConfiguracoesCobrancas({ pagina, tamanhoPagina: TAMANHO_PAGINA, ...(idCategoria ? { idCategoria: Number(idCategoria) } : {}) });
  const detalhe = useConfiguracaoCobrancas(typeof edicao === 'number' ? edicao : null);
  const desativar = useDesativarConfiguracaoCobrancas();
  const aviso = useAviso();
  const enviando = useRef(false);

  /** Título do painel (qualquer um dos quatro estados) e o próprio painel: alvo do foco e da rolagem. */
  const refTituloPainel = useRef<HTMLHeadingElement>(null);
  const refPainel = useRef<HTMLElement>(null);
  /**
   * Foco pedido por uma ação que muda o painel: é levado ao título quando ele existir na tela (o detalhe pode estar
   * carregando). Feito depois de cada render, por isso o pedido espera o título aparecer.
   */
  const pedidoFoco = useRef(false);
  useEffect(() => {
    if (!pedidoFoco.current || refTituloPainel.current === null) return;
    pedidoFoco.current = false;
    focarPainelLateral(refTituloPainel.current, refPainel.current);
  });

  function pedirFocoPainel() {
    pedidoFoco.current = true;
  }

  function focarTituloPainel() {
    focarPainelLateral(refTituloPainel.current, refPainel.current);
  }

  async function confirmarDesativacao() {
    if (!desativacao || enviando.current) return;
    enviando.current = true;
    try {
      await desativar.mutateAsync(desativacao.idConfiguracao);
      aviso.sucesso(M.desativado);
      setDesativacao(null);
      setPagina(1);
      pedirFocoPainel();
    } catch (erro: unknown) {
      aviso.erro(obterMensagemErro(erro));
    } finally {
      enviando.current = false;
    }
  }

  function selecionarPolitica(idConfiguracao: number) {
    pedirFocoPainel();
    setEdicao(idConfiguracao);
    setDesativacao(null);
  }

  function pedirDesativacao(politica: ConfiguracaoCobrancasExtras) {
    pedirFocoPainel();
    setDesativacao(politica);
    setEdicao(null);
  }

  function novaPolitica() {
    pedirFocoPainel();
    setEdicao('nova');
    setDesativacao(null);
  }

  /** Cancelar, concluir ou fechar: o painel volta ao estado vazio e o foco vai ao título dele. */
  function fecharPainel() {
    pedirFocoPainel();
    setEdicao(null);
  }

  function cancelarDesativacao() {
    pedirFocoPainel();
    setDesativacao(null);
  }

  /** Política aberta para edição (ou desativação), para marcar a linha na lista. */
  const linhaAberta = typeof edicao === 'number' ? edicao : (desativacao?.idConfiguracao ?? null);

  const colunas: ColunaTabela<ConfiguracaoCobrancasExtras>[] = [
    {
      chave: 'categoria',
      titulo: M.colunaCategoria,
      renderizar: (politica) =>
        somenteConsulta ? (
          <span className="font-semibold text-preto">{politica.categoriaNome}</span>
        ) : (
          <button
            type="button"
            aria-label={M.editarDaCategoria(politica.categoriaNome)}
            onClick={() => selecionarPolitica(politica.idConfiguracao)}
            className="min-h-10 rounded-controle text-left font-semibold text-preto underline decoration-linha-cinza underline-offset-4 hover:decoration-preto focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento"
          >
            {politica.categoriaNome}
          </button>
        ),
    },
    {
      chave: 'km',
      titulo: M.colunaKm,
      renderizar: (politica) => `${formatarMoeda(politica.valorKmExcedente)} / km`,
      classe: 'tabular-nums text-texto-secundario',
    },
    {
      chave: 'franquia',
      titulo: M.colunaFranquia,
      renderizar: (politica) =>
        `${formatarNumero(politica.franquiaKm)} km ${politica.baseFranquia === 'TOTAL' ? M.franquiaTotal : M.franquiaDiaria}`,
      classe: 'text-texto-secundario',
    },
    {
      chave: 'tanque',
      titulo: M.colunaTanque,
      renderizar: (politica) => formatarMoeda(politica.valorTanqueCompleto),
      classe: 'tabular-nums text-texto-secundario',
    },
    {
      chave: 'tolerancia',
      titulo: M.colunaTolerancia,
      renderizar: (politica) => `${formatarNumero(politica.toleranciaAtrasoMinutos)} min`,
      classe: 'tabular-nums text-texto-secundario',
    },
    {
      chave: 'atraso',
      titulo: M.colunaAtraso,
      renderizar: (politica) =>
        `${formatarMoeda(politica.valorUnidadeAtraso)} ${politica.unidadeAtraso === 'HORA' ? M.atrasoPorHora : M.atrasoPorDiaria}`,
      classe: 'tabular-nums text-texto-secundario',
    },
    {
      chave: 'versao',
      titulo: M.colunaVersao,
      renderizar: (politica) => (
        <div className="flex flex-col">
          <span className="font-semibold text-preto">v{politica.versao}</span>
          <span className="text-corpo-denso text-texto-secundario">{M.versaoDesde(politica.updatedAtStr)}</span>
        </div>
      ),
    },
  ];

  // Só quando há uma política escolhida para editar: a consulta dela já chegou.
  const politicaEditada = typeof edicao === 'number' ? detalhe.data : undefined;
  const itens = lista.data?.itens ?? [];

  /** Título do painel: um único `h2` por vez, focável por script (o foco vai a ele ao abrir ou fechar o painel). */
  const tituloPainel = (texto: string) => (
    <h2 ref={refTituloPainel} id={ID_TITULO_PAINEL} tabIndex={-1} className="text-titulo-secao text-preto focus:outline-none">
      {texto}
    </h2>
  );

  return (
    <ConteudoBackOffice>
      <CabecalhoPaginaBackOffice
        titulo={M.tituloPagina}
        descricao={somenteConsulta ? undefined : M.descricaoPagina}
        acoes={
          somenteConsulta ? undefined : (
            <Botao icone="add" onClick={novaPolitica}>
              {M.botaoNova}
            </Botao>
          )
        }
      />

      <div className="flex min-w-0 flex-col gap-6 xl:flex-row xl:items-start">
        <section aria-labelledby="titulo-politicas" className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="titulo-politicas" className="text-titulo-secao text-preto">
              {M.secaoLista}
            </h2>
            <div className="w-full sm:w-64">
              <Select
                rotulo={M.filtroRotulo}
                ocultarRotulo
                altura="filtro"
                opcaoVazia={M.filtroTodas}
                value={idCategoria}
                opcoes={(categorias.data?.itens ?? []).map((c) => ({ valor: String(c.idCategoria), rotulo: c.nome }))}
                onChange={(evento) => {
                  setIdCategoria(evento.target.value);
                  setPagina(1);
                }}
              />
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-painel border border-linha bg-branco">
            {lista.isError && !lista.data ? (
              <EstadoErro
                mensagem={obterMensagemErro(lista.error)}
                aoTentarNovamente={() => {
                  void lista.refetch();
                }}
                tentando={lista.isFetching}
              />
            ) : (
              <>
                <Tabela<ConfiguracaoCobrancasExtras>
                  colunas={colunas}
                  dados={itens}
                  obterChave={(politica) => politica.idConfiguracao}
                  legenda={M.secaoLista}
                  carregando={lista.isPending}
                  vazio={<EstadoVazio titulo={M.listaVazia} />}
                  marcarLinha={(politica) => politica.idConfiguracao === linhaAberta}
                />
                {lista.data && (
                  <div className="border-t border-linha">
                    <Paginacao
                      pagina={lista.data.pagina}
                      tamanhoPagina={lista.data.tamanhoPagina}
                      total={lista.data.total}
                      aoMudarPagina={setPagina}
                      desabilitada={lista.isFetching}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <Nota>{M.notaSemPolitica}</Nota>
        </section>

        {!somenteConsulta && (
          <aside
            ref={refPainel}
            aria-labelledby={ID_TITULO_PAINEL}
            className="flex min-w-0 w-full flex-col gap-4 rounded-painel border border-linha bg-branco p-6 xl:w-[420px] xl:shrink-0"
          >
            {desativacao ? (
              <>
                {tituloPainel(M.desativarTitulo)}
                <p className="text-corpo-denso text-texto-secundario">{M.desativarPergunta(desativacao.categoriaNome)}</p>
                <div className="flex flex-wrap gap-3">
                  <Botao
                    variante="perigo"
                    carregando={desativar.isPending}
                    disabled={desativar.isPending}
                    onClick={() => {
                      void confirmarDesativacao();
                    }}
                  >
                    {M.desativarConfirmar}
                  </Botao>
                  <Botao variante="contorno" disabled={desativar.isPending} onClick={cancelarDesativacao}>
                    {M.desativarCancelar}
                  </Botao>
                </div>
              </>
            ) : edicao === 'nova' ? (
              <>
                {tituloPainel(M.asideNova)}
                <FormularioConfiguracaoCobrancas
                  key="nova"
                  aoConcluir={fecharPainel}
                  aoCancelar={fecharPainel}
                  aoAcionarSalvar={focarTituloPainel}
                />
              </>
            ) : typeof edicao === 'number' ? (
              detalhe.isPending ? (
                <CarregandoPagina />
              ) : detalhe.isError ? (
                <EstadoErro
                  mensagem={obterMensagemErro(detalhe.error)}
                  aoTentarNovamente={() => {
                    void detalhe.refetch();
                  }}
                />
              ) : politicaEditada ? (
                <>
                  {tituloPainel(M.asideEditar)}
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-pilula bg-cinza-medio px-3 py-1 text-corpo-denso font-semibold text-preto">
                      {M.chipVersao(politicaEditada.versao)}
                    </span>
                    <p className="text-corpo-denso text-texto-secundario">
                      {M.resumoNovaVersao(politicaEditada.categoriaNome, politicaEditada.versao)}
                    </p>
                  </div>
                  <FormularioConfiguracaoCobrancas
                    key={edicao}
                    inicial={politicaEditada}
                    aoConcluir={fecharPainel}
                    aoCancelar={fecharPainel}
                    aoAcionarSalvar={focarTituloPainel}
                    recarregar={async () => {
                      const atual = await detalhe.refetch({ throwOnError: true });
                      if (!atual.data) throw new Error('Política indisponível.');
                      return atual.data;
                    }}
                  />
                  <div className="flex border-t border-linha pt-4">
                    <Botao variante="perigo" disabled={desativar.isPending} onClick={() => pedirDesativacao(politicaEditada)}>
                      {M.botaoDesativar}
                    </Botao>
                  </div>
                </>
              ) : null
            ) : (
              <>
                {tituloPainel(M.asideVazioTitulo)}
                <p className="text-corpo-denso text-texto-secundario">{M.asideVazio}</p>
              </>
            )}
          </aside>
        )}
      </div>
    </ConteudoBackOffice>
  );
}
