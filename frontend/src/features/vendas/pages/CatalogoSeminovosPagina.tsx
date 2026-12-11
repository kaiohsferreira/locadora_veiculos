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
  CATALOGO_BOTAO_LIMPAR,
  CATALOGO_BUSCA_MARCA,
  CATALOGO_BUSCA_MARCA_EXEMPLO,
  CATALOGO_ORDENACAO_PRECO,
  CATALOGO_ROTULO_ESTOQUE,
  CATALOGO_ROTULO_ITENS,
  CATALOGO_ROTULO_LISTA,
  CATALOGO_SUBTITULO,
  CATALOGO_TITULO_DOCUMENTO,
  CATALOGO_TITULO_FILTROS,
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

/**
 * Grade da lista: 1 cartão por linha no celular, 2 a partir de 640px e 3 a partir de 1280px. Até 1279px a grade divide a
 * coluna ao lado da coluna de filtros (240px), por isso o terceiro cartão só entra na tela larga.
 */
const CLASSES_GRADE = 'grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3';

/** Grade de cartões cinzas enquanto a página carrega. Mesma proporção de foto do cartão real. */
function GradeCarregando() {
  return (
    <div className={CLASSES_GRADE} aria-busy="true">
      {Array.from({ length: CARTOES_CARREGANDO }, (_, indice) => (
        <div key={indice} className="flex flex-col overflow-hidden rounded-painel border border-linha bg-branco">
          <Esqueleto className="aspect-[4/3] w-full rounded-none" />
          <div className="flex flex-col gap-3 p-5">
            <Esqueleto className="h-5 w-3/4" />
            <Esqueleto className="h-7 w-1/2" />
            <Esqueleto className="h-12 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Faixa escura do topo (protótipo): título, subtítulo e o total de veículos à venda. */
function FaixaDestaque({ total }: { total: number | undefined }) {
  return (
    <section className="w-full bg-preto">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-[clamp(20px,5vw,72px)] py-10 md:flex-row md:items-end md:justify-between">
        <div className="flex max-w-2xl flex-col gap-3">
          <h1 className="largura-125 text-titulo-pagina text-branco">{CATALOGO_TITULO_PAGINA}</h1>
          <p className="text-corpo text-sobre-preto-secundario">{CATALOGO_SUBTITULO}</p>
        </div>
        <div className="flex items-baseline gap-3 border-l-2 border-sobre-preto-apagado pl-4">
          {total === undefined ? (
            <Esqueleto className="h-10 w-16" />
          ) : (
            <p className="text-numero-grande tabular-nums text-branco" data-testid="total-estoque">
              {textoTotalEstoque(total)}
            </p>
          )}
          <p className="text-corpo-denso text-sobre-preto-rotulo">{CATALOGO_ROTULO_ESTOQUE}</p>
        </div>
      </div>
    </section>
  );
}

/**
 * P6-FE-01 · Catálogo de seminovos (RF-26), protótipo 1360 px. Faixa escura com o total; no computador (a partir de 1024px)
 * uma coluna de 240px com os filtros sempre visíveis e a lista ao lado, em 3 colunas de cartões; a partir de 640px os
 * cartões ficam em 2 colunas. Paginação do servidor (20 por página). Os filtros e a página ficam no endereço; página além da
 * última volta para a última. Cada cartão leva à proposta de compra.
 *
 * P6-FE-04 · Abaixo de 1024px, a busca rápida por marca fica no topo da lista, com o botão que abre todos os filtros numa
 * janela, e a lista sai em uma coluna no celular.
 *
 * Fora do protótipo por não existirem no sistema: faixa de promoções, selos da faixa de destaque, "Itens inspecionados" e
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
          className={`${CLASSES_GRADE} transition-opacity motion-reduce:transition-none ${consulta.isPlaceholderData ? 'opacity-60' : ''}`}
          aria-busy={consulta.isPlaceholderData}
          aria-label={CATALOGO_ROTULO_LISTA}
        >
          {dados.itens.map((veiculo) => (
            <li key={veiculo.idVeiculo}>
              <CartaoSeminovo veiculo={veiculo} aoFalharFoto={aoFalharFoto} />
            </li>
          ))}
        </ul>
        <div className="border-t border-linha pt-6">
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

      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-[clamp(20px,5vw,72px)] py-9 lg:flex-row lg:items-start lg:gap-8">
        <aside className="flex w-full flex-col gap-5 lg:sticky lg:top-6 lg:w-60 lg:shrink-0" aria-label={CATALOGO_TITULO_FILTROS}>
          <form className="flex items-center gap-2 lg:hidden" aria-label={CATALOGO_BUSCA_MARCA} onSubmit={buscarPorMarca}>
            <label htmlFor="catalogo-busca-marca" className="sr-only">
              {CATALOGO_BUSCA_MARCA}
            </label>
            <div className="relative min-w-0 flex-1">
              <Icone
                nome="search"
                tamanho={20}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-texto-secundario"
              />
              <input
                id="catalogo-busca-marca"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                maxLength={40}
                placeholder={CATALOGO_BUSCA_MARCA_EXEMPLO}
                value={campos.marca}
                onChange={(evento) => mudarCampo('marca', evento.target.value)}
                className="h-11 w-full rounded-controle border-[1.5px] border-borda-campo bg-branco pl-10 pr-3 text-corpo-denso text-preto placeholder:text-texto-secundario focus:border-preto"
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
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-controle bg-preto text-branco transition-colors hover:bg-preto-superficie-alta motion-reduce:transition-none"
              data-testid="abrir-filtros-celular"
            >
              <Icone nome="tune" tamanho={20} />
              {filtrosAtivos > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-pilula bg-branco px-1 text-micro font-semibold text-preto">
                  {filtrosAtivos}
                </span>
              )}
            </button>
          </form>
          {erros.marca && <p className="-mt-3 text-corpo-denso text-erro-texto lg:hidden">{erros.marca}</p>}

          <div className="hidden flex-col gap-5 rounded-painel border border-linha bg-branco p-5 lg:flex">
            <h2 className="text-titulo-secao text-preto">{CATALOGO_TITULO_FILTROS}</h2>
            <FormularioFiltros
              idBase="filtro"
              campos={campos}
              erros={erros}
              aoMudar={mudarCampo}
              aoAplicar={aplicar}
              aoLimpar={limpar}
              disposicao="lateral"
            />
          </div>
        </aside>

        <section ref={topoDaLista} className="flex min-w-0 flex-1 scroll-mt-24 flex-col gap-5" aria-label={CATALOGO_ROTULO_LISTA}>
          <div className="flex flex-col gap-3 border-b border-linha pb-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-titulo-secao text-preto lg:hidden">{CATALOGO_TITULO_LISTA_CELULAR}</h2>
            {mostrarResumo && (
              <p className="text-corpo-denso text-texto-secundario" aria-live="polite">
                <span className="font-semibold text-preto" data-testid="em-destaque">
                  {textoEmDestaque(dados.itens.length)}
                </span>
                {', '}
                {CATALOGO_ORDENACAO_PRECO}
              </p>
            )}
          </div>
          <EtiquetasFiltros etiquetas={etiquetas} aoRemover={(chave) => irPara(removerFiltro(filtro, chave))} />
          {lista}
        </section>
      </div>

      <Modal aberto={janelaAberta} aoFechar={fecharJanela} titulo={CATALOGO_BOTAO_FILTROS}>
        <FormularioFiltros idBase="filtro-janela" campos={campos} erros={erros} aoMudar={mudarCampo} aoAplicar={aplicar} aoLimpar={limpar} />
      </Modal>
    </div>
  );
}
