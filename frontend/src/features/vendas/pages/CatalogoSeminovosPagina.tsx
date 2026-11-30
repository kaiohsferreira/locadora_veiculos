import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Botao, EstadoErro, EstadoVazio, Esqueleto, Icone, Modal, Paginacao } from '@/components/ui';
import { useAoFalharFotoCapa } from '@/features/area-cliente/hooks/useAoFalharFotoCapa';
import { CartaoSeminovo } from '@/features/vendas/catalogo/CartaoSeminovo';
import { escreverFiltroNoEndereco, lerFiltroDoEndereco, paginaCorrigida } from '@/features/vendas/catalogo/enderecoCatalogo';
import { EtiquetasFiltros } from '@/features/vendas/catalogo/EtiquetasFiltros';
import {
  CAMPOS_FILTRO_VAZIOS,
  camposParaFiltro,
  contarFiltrosAtivos,
  etiquetasFiltro,
  filtroParaCampos,
  filtrosValidos,
  removerFiltro,
  validarCamposFiltro,
  type CamposFiltro,
  type ChaveFiltroCatalogo,
} from '@/features/vendas/catalogo/filtrosCatalogo';
import { FormularioFiltros } from '@/features/vendas/catalogo/FormularioFiltros';
import { rascunhoDaJanela } from '@/features/vendas/catalogo/rascunhoCatalogo';
import { useCatalogoSeminovos } from '@/features/vendas/hooks/useCatalogoSeminovos';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import {
  CATALOGO_BOTAO_BUSCAR,
  CATALOGO_BOTAO_FILTROS,
  CATALOGO_BUSCA_MARCA,
  CATALOGO_BUSCA_MARCA_EXEMPLO,
  CATALOGO_BOTAO_LIMPAR,
  CATALOGO_ORDEM_MENOR_PRECO,
  CATALOGO_ORDENADO_POR,
  CATALOGO_ROTULO_ESTOQUE,
  CATALOGO_ROTULO_ITENS,
  CATALOGO_ROTULO_LISTA,
  CATALOGO_SUBTITULO,
  CATALOGO_TITULO_DOCUMENTO,
  CATALOGO_TITULO_LISTA_CELULAR,
  CATALOGO_TITULO_PAGINA,
  CATALOGO_VAZIO_FILTRADO_TEXTO,
  CATALOGO_VAZIO_FILTRADO_TITULO,
  CATALOGO_VAZIO_TEXTO,
  CATALOGO_VAZIO_TITULO,
  textoAbrirFiltros,
  textoEmDestaque,
  textoTotalEstoque,
} from '@/lib/mensagensCatalogo';
import type { FiltroCatalogo } from '@/types/vendas';

/** Quantos cartões cinzas aparecem enquanto a página carrega. */
const CARTOES_CARREGANDO = 6;

/** Classes da grade do desenho: 1 cartão por linha no celular, 2 em tela média e 3 em tela larga. */
const CLASSES_GRADE = 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3';

/** Id do painel dos filtros, para o botão "Filtros Avançados" dizer o que abre. */
const ID_PAINEL_FILTROS = 'catalogo-filtros-avancados';

/** Grade de cartões cinzas enquanto a página carrega. */
function GradeCarregando() {
  return (
    <div className={CLASSES_GRADE} aria-busy="true">
      {Array.from({ length: CARTOES_CARREGANDO }, (_, indice) => (
        <div key={indice} className="flex flex-col gap-3 rounded-cartao bg-branco p-4 shadow-cartao">
          <Esqueleto className="h-48 w-full md:h-56" />
          <Esqueleto className="h-5 w-3/4" />
          <Esqueleto className="h-4 w-1/2" />
          <Esqueleto className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

/** Faixa de destaque do desenho 24: título, subtítulo e o total de veículos à venda. */
function FaixaDestaque({ total }: { total: number | undefined }) {
  return (
    <section className="w-full bg-navy">
      <div className="mx-auto flex min-h-[200px] w-full max-w-7xl flex-col justify-center gap-3 px-4 pb-10 pt-6 sm:px-6 md:min-h-[280px] md:gap-4 md:pb-12 md:pt-8 lg:px-8">
        <div className="flex max-w-2xl flex-col gap-2">
          <h1 className="text-secao font-bold tracking-tight text-branco md:text-titulo">{CATALOGO_TITULO_PAGINA}</h1>
          <p className="text-corpo-denso text-steel-palido md:text-corpo">{CATALOGO_SUBTITULO}</p>
        </div>
        <div className="grid max-w-2xl grid-cols-3 gap-4 pt-1">
          <div className="rounded-lg bg-navy-claro p-2">
            {total === undefined ? (
              <Esqueleto className="h-7 w-16" />
            ) : (
              <p className="text-secao font-bold text-branco tabular-nums" data-testid="total-estoque">
                {textoTotalEstoque(total)}
              </p>
            )}
            <p className="text-legenda uppercase text-steel-neblina">{CATALOGO_ROTULO_ESTOQUE}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * P6-FE-01 · Catálogo de seminovos (RF-26), desenho 24_cat_logo_de_seminovos_web_desktop. Faixa de destaque com o total,
 * barra com "Filtros Avançados" (marca, preço, ano e km), "N veículos em destaque · Ordenado por: Menor Preço", grade de
 * 3 colunas e paginação do servidor (20 por página). Os filtros e a página ficam no endereço; página além da última volta
 * para a última. Cada cartão leva à proposta de compra.
 *
 * P6-FE-04 · No celular (desenho 23_cat_logo_de_seminovos, a partir de 375px): faixa compacta, busca rápida por marca com
 * o botão que abre todos os filtros numa janela, título "Veículos disponíveis" e cartões em uma coluna. A barra de
 * navegação de baixo do desenho é do layout do site, não desta tela, e fica para a tarefa do layout.
 *
 * Fora do desenho por não existirem no sistema: faixa de promoções, selos da faixa de destaque, "Itens inspecionados" e
 * "Histórico de sinistro", busca por modelo ou placa, pátio, pílulas de categoria com contagem, faixa do pátio, "Vantagens
 * Exclusivas", avaliação do usado e o cartão do showroom.
 */
export default function CatalogoSeminovosPagina() {
  useTituloDocumento(CATALOGO_TITULO_DOCUMENTO);
  const [parametros, setParametros] = useSearchParams();
  const chaveEndereco = parametros.toString();
  const filtro = useMemo(() => lerFiltroDoEndereco(new URLSearchParams(chaveEndereco)), [chaveEndereco]);

  const consulta = useCatalogoSeminovos(filtro);
  const aoFalharFoto = useAoFalharFotoCapa(() => {
    void consulta.refetch();
  });

  const [campos, setCampos] = useState<CamposFiltro>(() => filtroParaCampos(filtro));
  const [painelAberto, setPainelAberto] = useState(false);
  const [janelaAberta, setJanelaAberta] = useState(false);
  const topoDaLista = useRef<HTMLElement>(null);

  // O endereço manda: ao voltar pelo navegador ou tirar uma etiqueta, os campos mostram o filtro que está valendo.
  // Ajuste durante a renderização (padrão do React para estado derivado de uma mudança), sem efeito.
  const [enderecoDosCampos, setEnderecoDosCampos] = useState(chaveEndereco);
  if (enderecoDosCampos !== chaveEndereco) {
    setEnderecoDosCampos(chaveEndereco);
    setCampos(filtroParaCampos(filtro));
  }

  const erros = validarCamposFiltro(campos);
  const etiquetas = etiquetasFiltro(filtro);
  const filtrosAtivos = contarFiltrosAtivos(filtro);
  const dados = consulta.data;

  // Página além da última (endereço antigo ou carros que saíram): vai para a última página que existe.
  const paginaCerta = dados && !consulta.isPlaceholderData ? paginaCorrigida(filtro.pagina, dados.total, dados.tamanhoPagina) : null;
  useEffect(() => {
    if (paginaCerta !== null) setParametros(escreverFiltroNoEndereco({ ...filtro, pagina: paginaCerta }), { replace: true });
  }, [paginaCerta, filtro, setParametros]);

  function irPara(novoFiltro: FiltroCatalogo) {
    setParametros(escreverFiltroNoEndereco(novoFiltro));
  }

  function mudarCampo(campo: ChaveFiltroCatalogo, valor: string) {
    setCampos((anteriores) => ({ ...anteriores, [campo]: valor }));
  }

  function aplicar() {
    if (!filtrosValidos(erros)) return;
    irPara(camposParaFiltro(campos));
    setJanelaAberta(false);
  }

  function buscarPorMarca(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    aplicar();
  }

  // Abrir e fechar a janela trocam o rascunho pelo que vale no endereço; a marca da busca rápida é mantida.
  function abrirJanela() {
    setCampos((atuais) => rascunhoDaJanela(filtro, atuais));
    setJanelaAberta(true);
  }

  function fecharJanela() {
    setCampos((atuais) => rascunhoDaJanela(filtro, atuais));
    setJanelaAberta(false);
  }

  function limpar() {
    setCampos(CAMPOS_FILTRO_VAZIOS);
    setParametros(new URLSearchParams());
    setJanelaAberta(false);
  }

  function alternarPainel() {
    if (!painelAberto) setCampos(filtroParaCampos(filtro));
    setPainelAberto(!painelAberto);
  }

  function mudarPagina(pagina: number) {
    irPara({ ...filtro, pagina });
    topoDaLista.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  let lista;
  if (consulta.isError) {
    lista = (
      <EstadoErro
        mensagem={obterMensagemErro(consulta.error)}
        aoTentarNovamente={() => void consulta.refetch()}
        tentando={consulta.isFetching}
      />
    );
  } else if (dados === undefined || paginaCerta !== null) {
    lista = <GradeCarregando />;
  } else if (dados.itens.length === 0) {
    lista =
      filtrosAtivos > 0 ? (
        <EstadoVazio
          icone="search_off"
          titulo={CATALOGO_VAZIO_FILTRADO_TITULO}
          descricao={CATALOGO_VAZIO_FILTRADO_TEXTO}
          acao={
            <Botao variante="contorno" onClick={limpar}>
              {CATALOGO_BOTAO_LIMPAR}
            </Botao>
          }
        />
      ) : (
        <EstadoVazio icone="directions_car" titulo={CATALOGO_VAZIO_TITULO} descricao={CATALOGO_VAZIO_TEXTO} />
      );
  } else {
    lista = (
      <div className="flex flex-col gap-8">
        <ul
          className={`${CLASSES_GRADE} transition-opacity ${consulta.isPlaceholderData ? 'opacity-60' : ''}`}
          aria-busy={consulta.isPlaceholderData}
          aria-label={CATALOGO_ROTULO_LISTA}
        >
          {dados.itens.map((veiculo) => (
            <li key={veiculo.idVeiculo}>
              <CartaoSeminovo veiculo={veiculo} aoFalharFoto={aoFalharFoto} />
            </li>
          ))}
        </ul>
        <div className="rounded-cartao bg-branco shadow-cartao">
          <Paginacao
            pagina={dados.pagina}
            tamanhoPagina={dados.tamanhoPagina}
            total={dados.total}
            aoMudarPagina={mudarPagina}
            desabilitada={consulta.isPlaceholderData}
            rotuloItens={CATALOGO_ROTULO_ITENS}
          />
        </div>
      </div>
    );
  }

  const mostrarResumo = dados !== undefined && !consulta.isError && paginaCerta === null;

  return (
    <div className="flex w-full flex-col">
      <FaixaDestaque total={consulta.isError ? undefined : dados?.total} />

      <div className="mx-auto -mt-6 flex w-full max-w-7xl flex-col gap-6 px-4 pb-8 sm:px-6 md:gap-8 lg:px-8">
        <section className="relative rounded-cartao bg-branco p-4 shadow-elevado md:p-6" aria-label={CATALOGO_BOTAO_FILTROS}>
          <form className="flex items-center gap-2 md:hidden" aria-label={CATALOGO_BUSCA_MARCA} onSubmit={buscarPorMarca}>
            <label htmlFor="catalogo-busca-marca" className="sr-only">
              {CATALOGO_BUSCA_MARCA}
            </label>
            <div className="relative min-w-0 flex-1">
              <Icone nome="search" tamanho={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-contorno" />
              <input
                id="catalogo-busca-marca"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={40}
                placeholder={CATALOGO_BUSCA_MARCA_EXEMPLO}
                value={campos.marca}
                onChange={(evento) => mudarCampo('marca', evento.target.value)}
                className="h-11 w-full rounded-lg bg-steel-fundo pl-10 pr-3 text-corpo-denso text-texto placeholder:text-contorno focus:outline-none focus:ring-2 focus:ring-orange"
              />
            </div>
            <button type="submit" className="sr-only">
              {CATALOGO_BOTAO_BUSCAR}
            </button>
            <button
              type="button"
              onClick={abrirJanela}
              aria-haspopup="dialog"
              aria-label={textoAbrirFiltros(filtrosAtivos)}
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-navy-claro text-branco hover:bg-navy"
              data-testid="abrir-filtros-celular"
            >
              <Icone nome="tune" tamanho={20} />
              {filtrosAtivos > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-orange px-1 text-micro text-branco">
                  {filtrosAtivos}
                </span>
              )}
            </button>
          </form>
          {erros.marca && <p className="mt-1 text-legenda text-status-perigo md:hidden">{erros.marca}</p>}

          <div className="hidden flex-col items-stretch gap-4 md:flex lg:flex-row lg:items-center lg:justify-end">
            <button
              type="button"
              onClick={alternarPainel}
              aria-expanded={painelAberto}
              aria-controls={ID_PAINEL_FILTROS}
              className="flex h-11 items-center justify-center gap-2 rounded-lg bg-navy-claro px-6 text-corpo-denso font-semibold text-branco hover:bg-navy"
            >
              <Icone nome="tune" tamanho={18} />
              {filtrosAtivos > 0 ? `${CATALOGO_BOTAO_FILTROS} (${filtrosAtivos})` : CATALOGO_BOTAO_FILTROS}
            </button>
          </div>

          <div id={ID_PAINEL_FILTROS} className={painelAberto ? 'mt-6 hidden border-t border-borda pt-6 md:block' : 'hidden'}>
            <FormularioFiltros idBase="filtro" campos={campos} erros={erros} aoMudar={mudarCampo} aoAplicar={aplicar} aoLimpar={limpar} />
          </div>

          <div className="-mx-4 -mb-4 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-b-cartao bg-steel-fundo px-4 py-2 md:-mx-6 md:-mb-6 md:px-6">
            <EtiquetasFiltros etiquetas={etiquetas} aoRemover={(chave) => irPara(removerFiltro(filtro, chave))} />
            {mostrarResumo && (
              <p className="ml-auto flex items-center gap-2 text-corpo-denso text-contorno" aria-live="polite">
                <span className="font-semibold text-texto" data-testid="em-destaque">
                  {textoEmDestaque(dados.itens.length)}
                </span>
                <span className="h-1 w-1 rounded-full bg-contorno-suave" aria-hidden="true" />
                <span>
                  {CATALOGO_ORDENADO_POR} <strong className="font-semibold text-texto">{CATALOGO_ORDEM_MENOR_PRECO}</strong>
                </span>
              </p>
            )}
          </div>
        </section>

        <section ref={topoDaLista} className="flex min-w-0 scroll-mt-24 flex-col gap-4" aria-label={CATALOGO_ROTULO_LISTA}>
          <h2 className="text-legenda font-semibold uppercase tracking-wide text-texto-suave md:hidden">{CATALOGO_TITULO_LISTA_CELULAR}</h2>
          {lista}
        </section>
      </div>

      <Modal aberto={janelaAberta} aoFechar={fecharJanela} titulo={CATALOGO_BOTAO_FILTROS}>
        <FormularioFiltros idBase="filtro-janela" campos={campos} erros={erros} aoMudar={mudarCampo} aoAplicar={aplicar} aoLimpar={limpar} />
      </Modal>
    </div>
  );
}
