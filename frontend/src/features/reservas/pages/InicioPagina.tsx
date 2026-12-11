import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import inicioCarro from '@/assets/redesign/inicio-carro.jpg';
import { EstadoErro, Icone, LinkAcao } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { aoFalharFotoCapa, criarControleNovaConsultaFoto, primeiraMensagemErroFotoCapa, urlImagemExibida } from '@/lib/fotosVeiculo';
import { MENSAGENS_BUSCA as texto } from '@/lib/mensagensBusca';
import { CAMINHOS } from '@/routes/caminhos';
import { CamposPeriodoBusca } from '../busca/CamposPeriodoBusca';
import { BUSCA_VAZIA, hojeLocal, montarParametrosBusca, validarBusca, type ErrosBusca, type RascunhoBusca } from '../busca/parametrosBusca';
import { useCategoriasVeiculos } from '../hooks/useVeiculosDisponiveis';

/** Aba do protótipo (`.tb`): 52 px de altura e sublinhado preto de 3 px na aba ativa. */
const CLASSE_ABA =
  '-mb-px inline-flex min-h-[52px] items-center border-b-[3px] font-semibold text-texto-secundario transition-colors motion-reduce:transition-none hover:text-preto';
const CLASSE_ABA_ATIVA = `${CLASSE_ABA} border-preto text-preto`;
const CLASSE_ABA_INATIVA = `${CLASSE_ABA} border-transparent`;

/** P3-FE-01 · Pesquisa de aluguel e acesso ao catálogo de seminovos (desenho Main.html). */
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
    <div className="bg-branco">
      {/* O protótipo também traz horários, mapa, selos, modelos, vantagens e indicadores comerciais sem suporte nos
          dados da página. O preço inicial por categoria segue em decisão. */}
      <section aria-labelledby="titulo-inicio" className="flex flex-wrap bg-preto text-sobre-preto">
        <div className="flex min-w-0 flex-[1_1_520px] flex-col justify-center gap-5 pb-[72px] pl-[clamp(20px,5vw,72px)] pr-12 pt-[72px] sm:pb-[128px]">
          <h1 id="titulo-inicio" className="max-w-xl break-words text-titulo-inicio largura-125 text-balance text-sobre-preto">
            {texto.tituloInicio}
          </h1>
          <p className="max-w-[440px] text-apoio-hero text-sobre-preto-secundario">{texto.subtituloInicio}</p>
        </div>
        <div className="relative min-h-[280px] flex-[1_1_480px] bg-preto sm:min-h-[460px]">
          <img src={inicioCarro} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        </div>
      </section>

      <section aria-label={texto.buscarVeiculos} className="relative mx-auto -mt-[64px] w-full max-w-[1440px] px-[clamp(20px,5vw,72px)]">
        <div className="flex flex-col gap-5 rounded-painel border border-linha bg-branco px-6 pb-6 pt-2 shadow-painel-busca">
          <nav aria-label={texto.modalidade} className="flex flex-wrap gap-x-7 border-b border-linha">
            <span aria-current="page" className={CLASSE_ABA_ATIVA}>{texto.alugar}</span>
            <Link to={CAMINHOS.seminovos} className={CLASSE_ABA_INATIVA}>{texto.comprar}</Link>
          </nav>
          <form noValidate onSubmit={enviar}>
            <CamposPeriodoBusca rascunho={rascunho} hoje={hoje} erros={erros} aoAlterar={alterar} textoBotao={texto.buscarVeiculos} />
          </form>
        </div>
      </section>

      <section
        aria-labelledby="titulo-categorias"
        className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-[clamp(20px,5vw,72px)] pb-24 pt-20"
      >
        <h2 id="titulo-categorias" className="text-titulo-lista text-preto">{texto.categorias}</h2>
        {categorias.isPending ? (
          <output className="block text-corpo-denso text-texto-apoio-escuro">{texto.carregandoCategorias}</output>
        ) : categorias.isError ? (
          <EstadoErro titulo={texto.erroCategorias} aoTentarNovamente={() => void categorias.refetch()} tentando={categorias.isFetching} />
        ) : categorias.data.itens.length === 0 ? (
          <p className="text-corpo-denso text-texto-apoio-escuro">{texto.semCategorias}</p>
        ) : (
          <>
            {erroFotoCategorias !== null && <AvisoFotoCategorias mensagem={erroFotoCategorias} />}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-x-6 gap-y-8">
              {categorias.data.itens.map((categoria) => {
                const parametros = montarParametrosBusca(rascunho);
                parametros.set('idCategoria', String(categoria.idCategoria));
                return (
                  <article key={categoria.idCategoria} className="group flex min-w-0 flex-col gap-3.5">
                    <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-painel bg-cinza-medio">
                      <FotoCategoria url={categoria.fotoCategoria?.url ?? null} aoFalhar={aoFalharFotoCategoria} />
                    </div>
                    <div className="flex flex-1 flex-col gap-1">
                      <h3 className="break-words text-nome-categoria text-preto">{categoria.nome}</h3>
                      {categoria.descricao && <p className="break-words text-corpo text-texto-secundario">{categoria.descricao}</p>}
                      <LinkAcao
                        to={{ pathname: CAMINHOS.resultadosBusca, search: parametros.toString() }}
                        aria-label={texto.verCategoriaNome(categoria.nome)}
                        className="self-start"
                      >
                        {texto.verCategoria}
                      </LinkAcao>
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
  if (exibida === null) return <Icone nome="directions_car" tamanho={48} className="text-texto-secundario" />;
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
      className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.04]"
    />
  );
}

/** Aviso único acima dos cartões quando alguma foto de categoria veio com erro. Mesmo padrão dos avisos de foto. */
function AvisoFotoCategorias({ mensagem }: { mensagem: string }) {
  return (
    <output className="flex items-center gap-2 rounded-controle bg-situacao-pendente-fundo px-4 py-3 text-corpo-denso text-situacao-pendente-texto">
      <Icone nome="image_not_supported" tamanho={18} />
      <span>{mensagem}</span>
    </output>
  );
}
