import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BotaoLink, EstadoErro, Icone } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { aoFalharFotoCapa, criarControleNovaConsultaFoto, primeiraMensagemErroFotoCapa, urlImagemExibida } from '@/lib/fotosVeiculo';
import { MENSAGENS_BUSCA as texto } from '@/lib/mensagensBusca';
import { CAMINHOS } from '@/routes/caminhos';
import { CamposPeriodoBusca } from '../busca/CamposPeriodoBusca';
import { BUSCA_VAZIA, hojeLocal, montarParametrosBusca, validarBusca, type ErrosBusca, type RascunhoBusca } from '../busca/parametrosBusca';
import { useCategoriasVeiculos } from '../hooks/useVeiculosDisponiveis';

/** P3-FE-01 · Pesquisa de aluguel e acesso ao catálogo de seminovos. */
export default function InicioPagina() {
  useTituloDocumento(texto.tituloInicio);
  const navegar = useNavigate();
  const hoje = hojeLocal();
  const categorias = useCategoriasVeiculos();
  /** Uma consulta extra por visita quando alguma foto de categoria não abre (ver `aoFalharFotoCategoria`). */
  const [controleFoto] = useState(criarControleNovaConsultaFoto);
  /** Primeira frase de erro de foto entre as categorias: o aviso aparece uma vez, acima dos cartões. */
  const erroFotoCategorias = primeiraMensagemErroFotoCapa(
    (categorias.data?.itens ?? []).map((categoria) => ({ erroFotoCapa: categoria.erroFotoCategoria })),
  );
  const [rascunho, definirRascunho] = useState<RascunhoBusca>(BUSCA_VAZIA);
  const [tentouBuscar, definirTentouBuscar] = useState(false);
  const erros: ErrosBusca = tentouBuscar ? validarBusca(rascunho, hoje) : {};

  function aoFalharFotoCategoria() {
    aoFalharFotoCapa(controleFoto, () => void categorias.refetch());
  }

  function alterar(campo: keyof RascunhoBusca, valor: string) {
    definirRascunho((atual) => ({ ...atual, [campo]: valor }));
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    definirTentouBuscar(true);
    if (Object.keys(validarBusca(rascunho, hoje)).length > 0) return;
    navegar({ pathname: CAMINHOS.resultadosBusca, search: montarParametrosBusca(rascunho).toString() });
  }

  return (
    <div className="bg-offwhite">
      {/* O protótipo também traz horários, mapa, selos, modelos, vantagens e indicadores comerciais sem suporte nos
          dados da página. O preço inicial por categoria segue em decisão. */}
      <section aria-labelledby="titulo-inicio" className="bg-gradient-to-br from-navy-escuro via-navy to-navy-claro pb-6 pt-5 sm:pb-24 sm:pt-16 lg:pb-32">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 id="titulo-inicio" className="max-w-xl break-words text-titulo text-branco sm:text-titulo-hero">{texto.tituloInicio}</h1>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-4 pt-3 sm:-mt-12 sm:px-6 sm:pt-0 lg:px-8">
        <div className="overflow-hidden rounded-cartao bg-branco shadow-elevado">
          <nav aria-label={texto.modalidade} className="hidden flex-wrap gap-2 bg-steel-fundo px-4 pt-2 md:flex">
            <span aria-current="page" className="inline-flex items-center gap-2 rounded-t-cartao bg-branco px-4 py-3 text-corpo-denso font-semibold text-navy">
              <Icone nome="car_rental" tamanho={18} className="text-frota-oficina" /> {texto.alugar}
            </span>
            <Link to={CAMINHOS.seminovos} className="inline-flex items-center gap-2 rounded-t-cartao px-4 py-3 text-corpo-denso font-semibold text-navy hover:bg-steel-suave">
              <Icone nome="sell" tamanho={18} /> {texto.comprar}
            </Link>
          </nav>
          <form noValidate onSubmit={enviar} className="p-3 sm:p-6">
            <CamposPeriodoBusca rascunho={rascunho} hoje={hoje} erros={erros} aoAlterar={alterar} textoBotao={texto.buscarVeiculos} />
          </form>
        </div>
      </div>

      <section aria-labelledby="titulo-categorias" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-12 lg:px-8">
        <h2 id="titulo-categorias" className="mb-6 text-titulo-acesso text-navy">{texto.categorias}</h2>
        {categorias.isPending ? (
          <output className="block text-corpo-denso text-texto-apoio">{texto.carregandoCategorias}</output>
        ) : categorias.isError ? (
          <EstadoErro titulo={texto.erroCategorias} aoTentarNovamente={() => void categorias.refetch()} tentando={categorias.isFetching} />
        ) : categorias.data.itens.length === 0 ? (
          <p className="text-corpo-denso text-texto-apoio">{texto.semCategorias}</p>
        ) : (
          <>
            {erroFotoCategorias !== null && <AvisoFotoCategorias mensagem={erroFotoCategorias} />}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categorias.data.itens.map((categoria) => {
                const parametros = montarParametrosBusca(rascunho);
                parametros.set('idCategoria', String(categoria.idCategoria));
                return (
                  <article key={categoria.idCategoria} className="group flex min-w-0 flex-col overflow-hidden rounded-cartao border border-borda bg-branco shadow-cartao">
                    <div className="relative flex h-44 w-full items-center justify-center overflow-hidden bg-steel-fundo">
                      <FotoCategoria url={categoria.fotoCategoria?.url ?? null} aoFalhar={aoFalharFotoCategoria} />
                    </div>
                    <div className="flex flex-1 flex-col gap-3 p-4">
                      <h3 className="break-words text-titulo-md font-bold text-navy">{categoria.nome}</h3>
                      {categoria.descricao && <p className="break-words text-apoio text-texto-apoio">{categoria.descricao}</p>}
                      <BotaoLink
                        to={{ pathname: CAMINHOS.resultadosBusca, search: parametros.toString() }}
                        variante="secundario"
                        iconeDireita="chevron_right"
                        className="mt-auto max-sm:min-h-11 max-sm:whitespace-normal"
                        aria-label={texto.verCategoriaNome(categoria.nome)}
                      >
                        {texto.verCategoria}
                      </BotaoLink>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/** Foto da categoria no cartão. Sem foto, ou depois de a imagem falhar (e a consulta ser refeita), fica o ícone padrão. */
function FotoCategoria({ url, aoFalhar }: { url: string | null; aoFalhar: () => void }) {
  const [urlComFalha, definirUrlComFalha] = useState<string | null>(null);
  const exibida = urlImagemExibida(url, urlComFalha);
  if (exibida === null) return <Icone nome="directions_car" tamanho={48} className="text-navy" />;
  return (
    <img
      src={exibida}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        definirUrlComFalha(exibida);
        aoFalhar();
      }}
      className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
    />
  );
}

/** Aviso único acima dos cartões quando alguma foto de categoria veio com erro. Mesmo padrão dos avisos de foto. */
function AvisoFotoCategorias({ mensagem }: { mensagem: string }) {
  return (
    <output className="mb-6 flex items-center gap-2 rounded-cartao bg-status-pendente-fundo px-4 py-3 text-corpo-denso text-status-pendente">
      <Icone nome="image_not_supported" tamanho={18} />
      <span>{mensagem}</span>
    </output>
  );
}
