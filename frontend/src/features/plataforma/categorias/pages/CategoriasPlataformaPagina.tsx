import { useEffect, useRef, useState } from 'react';
import { Botao, EstadoErro, EstadoVazio, Modal, Paginacao, useAviso } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { aoFalharFotoCapa, criarControleNovaConsultaFoto } from '@/lib/fotosVeiculo';
import { ErroApi } from '@/types/api';
import {
  MENSAGEM_PLATAFORMA_ACAO_DESATIVAR,
  MENSAGEM_PLATAFORMA_BOTAO_CANCELAR,
  MENSAGEM_PLATAFORMA_BOTAO_NOVA,
  MENSAGEM_PLATAFORMA_CATEGORIAS,
  MENSAGEM_PLATAFORMA_CONFIRMAR_TEXTO,
  MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO,
  MENSAGEM_PLATAFORMA_DESCRICAO_CATEGORIAS,
  MENSAGEM_PLATAFORMA_ERRO_LISTA,
  MENSAGEM_PLATAFORMA_ERRO_REATIVAR_NOME_DUPLICADO,
  MENSAGEM_PLATAFORMA_MENU,
  MENSAGEM_PLATAFORMA_SUCESSO_DESATIVADA,
  MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA,
  MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS,
  MENSAGEM_PLATAFORMA_VAZIO,
  MENSAGEM_PLATAFORMA_VAZIO_COM_FILTRO,
  TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO,
} from '@/lib/mensagens';
import type { CategoriaPlataforma, SituacaoFiltroCategoria } from '@/types/plataforma';
import { FiltroSituacaoCategorias } from '../componentes/FiltroSituacaoCategorias';
import { PainelCategoria, type ModoPainelCategoria } from '../componentes/PainelCategoria';
import { TabelaCategorias } from '../componentes/TabelaCategorias';
import { useAlterarSituacaoCategoria, useCategoriasPlataforma } from '../hooks/useCategoriasPlataforma';
import {
  montarFiltroCategorias,
  SITUACAO_INICIAL_CATEGORIAS,
  TAMANHO_PAGINA_CATEGORIAS,
  temFiltroCategorias,
} from '../listagem/parametros';

/**
 * Aviso da reativação recusada. O 409 de nome repetido ganha a frase própria da reativação (a leitura é pelo texto do
 * servidor); os demais erros seguem a mensagem pronta de `obterMensagemErro`.
 */
function mensagemErroReativar(erro: unknown): string {
  if (erro instanceof ErroApi && erro.status === 409 && erro.mensagem === TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO) {
    return MENSAGEM_PLATAFORMA_ERRO_REATIVAR_NOME_DUPLICADO;
  }
  return obterMensagemErro(erro);
}

/**
 * Categorias de veículos na área da plataforma (administrador geral, parte 1). Lista com as desativadas conforme o
 * filtro, nova e editar pela gaveta, desativar com confirmação e reativar direto. Só a empresa operadora chega aqui
 * (a rota e o servidor conferem).
 */
export default function CategoriasPlataformaPagina() {
  useTituloDocumento(MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS);
  const aviso = useAviso();

  const [pagina, setPagina] = useState(1);
  const [situacao, setSituacao] = useState<SituacaoFiltroCategoria>(SITUACAO_INICIAL_CATEGORIAS);
  const consulta = useCategoriasPlataforma(montarFiltroCategorias(pagina, situacao));
  const dados = consulta.data;
  const alterarSituacao = useAlterarSituacaoCategoria();
  /** Uma consulta extra por visita quando alguma foto não abre (ver `aoFalharFotoCategoria`). */
  const [controleFoto] = useState(criarControleNovaConsultaFoto);

  // Página além da última (ex.: a última linha saiu da lista de ativas): volta para a última existente. Feito durante o
  // render, como o React indica para estado derivado; não há efeito nem laço, pois a página passa a caber.
  if (dados !== undefined) {
    const ultimaPagina = Math.max(1, Math.ceil(dados.total / TAMANHO_PAGINA_CATEGORIAS));
    if (pagina > ultimaPagina) setPagina(ultimaPagina);
  }

  const [painel, setPainel] = useState<ModoPainelCategoria | null>(null);
  const [paraDesativar, setParaDesativar] = useState<CategoriaPlataforma | null>(null);
  /** Botão que abriu a gaveta (ou a confirmação): recebe o foco de volta quando ela fecha. */
  const refGatilho = useRef<HTMLElement | null>(null);
  /** Título da página: destino do foco quando o botão da linha saiu da lista (filtro de ativas). */
  const refTitulo = useRef<HTMLHeadingElement>(null);
  /** Desativação concluída: ao fechar a confirmação, a página decide o foco (ver o efeito abaixo). */
  const focarTituloAoFecharDesativacao = useRef(false);
  /**
   * Ação de linha concluída (reativar ou desativar) cujo botão ainda estava na tela quando o foco foi decidido: o botão
   * sai na lista nova (troca de ação ou linha que some), então o foco vai para o título quando essa lista chega.
   */
  const focarTituloAposLista = useRef(false);

  /**
   * Foco para o título quando o botão que abriu a ação saiu da tela. Devolve true se o foco foi para o título.
   * Usado com o foco do Modal (desativar) e depois de reativar, que troca os botões da linha ou tira a linha da lista.
   */
  function focarTituloSeGatilhoSaiu(): boolean {
    const gatilho = refGatilho.current;
    if (gatilho !== null && gatilho.isConnected) return false;
    refTitulo.current?.focus();
    return true;
  }

  // Ao fechar a confirmação depois de desativar, o Modal devolve o foco ao botão que o abriu. Se esse botão saiu da
  // lista, a devolução não acha nada: então o foco vai para o título. O efeito roda depois da limpeza do Modal.
  // Se o botão ainda está na tela quando a gaveta fecha (a lista nova não chegou), fica pendente até a lista chegar.
  useEffect(() => {
    if (paraDesativar !== null || !focarTituloAoFecharDesativacao.current) return;
    focarTituloAoFecharDesativacao.current = false;
    focarTituloAposLista.current = !focarTituloSeGatilhoSaiu();
  }, [paraDesativar]);

  // Ação de linha concluída: quando a lista chega depois da mutação e o botão que a abriu saiu da tela, o foco vai para o
  // título. Este efeito só resgata foco perdido (null ou body): se a pessoa já está em outro controle (um filtro, por
  // exemplo), não mexe. A ref é consumida na primeira mudança de dados, mesmo que a leitura tenha falhado antes.
  useEffect(() => {
    if (!focarTituloAposLista.current) return;
    focarTituloAposLista.current = false;
    const ativo = document.activeElement;
    if (ativo === null || ativo === document.body) focarTituloSeGatilhoSaiu();
  }, [dados]);

  /**
   * Foto que não abre: refaz a consulta da lista uma vez por visita (o link assinado vence), e a gaveta lê a categoria
   * de novo da lista. Nas falhas seguintes não há nova consulta: a miniatura mostra o erro.
   */
  function aoFalharFotoCategoria() {
    aoFalharFotoCapa(controleFoto, () => void consulta.refetch());
  }

  /** A gaveta de edição mostra a categoria como está na lista agora (com a foto nova ou a troca), não o retrato da abertura. */
  function modoAtualDaGaveta(modo: ModoPainelCategoria): ModoPainelCategoria {
    if (modo.tipo === 'nova') return modo;
    const atual = dados?.itens.find((item) => item.idCategoria === modo.categoria.idCategoria);
    return atual === undefined ? modo : { tipo: 'edicao', categoria: atual };
  }

  /** Qualquer mudança de filtro volta para a primeira página. */
  function alterarFiltro(novaSituacao: SituacaoFiltroCategoria) {
    setSituacao(novaSituacao);
    setPagina(1);
  }

  function abrirNova(gatilho: HTMLElement) {
    refGatilho.current = gatilho;
    setPainel({ tipo: 'nova' });
  }

  function abrirEdicao(categoria: CategoriaPlataforma, gatilho: HTMLElement) {
    refGatilho.current = gatilho;
    setPainel({ tipo: 'edicao', categoria });
  }

  function pedirDesativacao(categoria: CategoriaPlataforma, gatilho: HTMLElement) {
    refGatilho.current = gatilho;
    setParaDesativar(categoria);
  }

  function confirmarDesativacao() {
    if (paraDesativar === null) return;
    alterarSituacao.mutate(
      { idCategoria: paraDesativar.idCategoria, ativo: false },
      {
        onSuccess: () => {
          aviso.sucesso(MENSAGEM_PLATAFORMA_SUCESSO_DESATIVADA);
          focarTituloAoFecharDesativacao.current = true;
          setParaDesativar(null);
        },
        onError: (erro) => {
          setParaDesativar(null);
          aviso.erro(obterMensagemErro(erro));
        },
      },
    );
  }

  function reativar(categoria: CategoriaPlataforma, gatilho: HTMLElement) {
    refGatilho.current = gatilho;
    alterarSituacao.mutate(
      { idCategoria: categoria.idCategoria, ativo: true },
      {
        onSuccess: () => {
          aviso.sucesso(MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA);
          focarTituloAposLista.current = !focarTituloSeGatilhoSaiu();
        },
        onError: (erro) => aviso.erro(mensagemErroReativar(erro)),
      },
    );
  }

  const idEmAndamento = alterarSituacao.isPending ? (alterarSituacao.variables?.idCategoria ?? null) : null;
  const modalAberto = paraDesativar !== null;
  const filtrado = temFiltroCategorias(situacao);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-legenda font-semibold uppercase tracking-wide text-texto-suave">
            <span className="text-texto">{MENSAGEM_PLATAFORMA_MENU}</span>
            <span aria-hidden="true">•</span>
            <span>{MENSAGEM_PLATAFORMA_CATEGORIAS}</span>
          </div>
          <h1 ref={refTitulo} tabIndex={-1} className="text-titulo text-navy focus:outline-none">
            {MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS}
          </h1>
          <p className="mt-1 text-corpo text-texto-suave">{MENSAGEM_PLATAFORMA_DESCRICAO_CATEGORIAS}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Botao icone="add" onClick={(evento) => abrirNova(evento.currentTarget)}>
            {MENSAGEM_PLATAFORMA_BOTAO_NOVA}
          </Botao>
        </div>
      </header>

      <section className="flex flex-col gap-4 rounded-cartao bg-branco p-4 shadow-cartao">
        <FiltroSituacaoCategorias valor={situacao} aoMudar={alterarFiltro} />
      </section>

      <section className="overflow-hidden rounded-cartao bg-branco shadow-cartao">
        {consulta.isError && !dados ? (
          <EstadoErro
            titulo={MENSAGEM_PLATAFORMA_ERRO_LISTA}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={() => void consulta.refetch()}
            tentando={consulta.isFetching}
          />
        ) : (
          <>
            <TabelaCategorias
              itens={dados?.itens ?? []}
              carregando={consulta.isPending}
              idEmAndamento={idEmAndamento}
              aoEditar={abrirEdicao}
              aoDesativar={pedirDesativacao}
              aoReativar={reativar}
              vazio={<EstadoVazio titulo={filtrado ? MENSAGEM_PLATAFORMA_VAZIO_COM_FILTRO : MENSAGEM_PLATAFORMA_VAZIO} />}
            />
            {dados && (
              <div className="border-t border-borda">
                <Paginacao
                  pagina={dados.pagina}
                  tamanhoPagina={dados.tamanhoPagina}
                  total={dados.total}
                  aoMudarPagina={setPagina}
                  desabilitada={consulta.isFetching}
                />
              </div>
            )}
          </>
        )}
      </section>

      <Modal
        aberto={modalAberto}
        aoFechar={() => {
          if (!alterarSituacao.isPending) setParaDesativar(null);
        }}
        titulo={MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO}
        tamanho="pequeno"
        fecharAoClicarFora={!alterarSituacao.isPending}
        rodape={
          <>
            <Botao variante="contorno" onClick={() => setParaDesativar(null)} disabled={alterarSituacao.isPending}>
              {MENSAGEM_PLATAFORMA_BOTAO_CANCELAR}
            </Botao>
            <Botao variante="perigo" onClick={confirmarDesativacao} carregando={alterarSituacao.isPending}>
              {MENSAGEM_PLATAFORMA_ACAO_DESATIVAR}
            </Botao>
          </>
        }
      >
        <p className="text-texto-suave">{MENSAGEM_PLATAFORMA_CONFIRMAR_TEXTO}</p>
      </Modal>

      {painel !== null && (
        <PainelCategoria
          modo={modoAtualDaGaveta(painel)}
          refGatilho={refGatilho}
          aoFechar={() => setPainel(null)}
          aoFalharFoto={aoFalharFotoCategoria}
        />
      )}
    </div>
  );
}
