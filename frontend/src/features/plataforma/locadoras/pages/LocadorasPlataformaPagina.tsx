import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { Botao, Esqueleto, EstadoErro, EstadoVazio, Modal, Paginacao, useAviso } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { formatarNumero } from '@/lib/formatters';
import {
  mensagemLocadoraConfirmarTexto,
  mensagemLocadorasCabecalhoTexto,
  MENSAGEM_LOCADORAS_CONFIRMAR_TITULO,
  MENSAGEM_LOCADORAS_ERRO_DETALHE,
  MENSAGEM_LOCADORAS_ERRO_LISTA,
  mensagemLocadorasRodapeItens,
  MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA,
  MENSAGEM_LOCADORAS_SUCESSO_REATIVADA,
  MENSAGEM_LOCADORAS_VAZIO,
  MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO,
  MENSAGEM_PLATAFORMA_ACAO_DESATIVAR,
  MENSAGEM_PLATAFORMA_BOTAO_CANCELAR,
  MENSAGEM_PLATAFORMA_DESCRICAO_LOCADORAS,
  MENSAGEM_PLATAFORMA_TITULO_LOCADORAS,
} from '@/lib/mensagens';
import { ehNumeroDoEndereco } from '@/features/plataforma/compartilhado/parametrosListagem';
import { useFocoAposAcaoDeLinha } from '@/features/plataforma/compartilhado/useFocoAposAcaoDeLinha';
import type { LocadoraPlataforma, LocadoraPlataformaDetalhe, SituacaoFiltroLocadora } from '@/types/plataformaLocadoras';
import { useVisaoGeralPlataforma } from '@/features/plataforma/visao-geral/useVisaoGeralPlataforma';
import { FiltrosLocadoras } from '../componentes/FiltrosLocadoras';
import { GavetaDetalheLocadora } from '../componentes/GavetaDetalheLocadora';
import { TabelaLocadoras } from '../componentes/TabelaLocadoras';
import {
  useAlterarSituacaoLocadora,
  useDetalheLocadoraPlataforma,
  useDetalheLocadoraParaConfirmacao,
  useLocadorasPlataforma,
} from '../hooks/useLocadorasPlataforma';
import {
  ATRASO_BUSCA_LOCADORAS_MS,
  idLocadoraDaUrl,
  montarFiltroLocadoras,
  PARAMETRO_URL_LOCADORA,
  PARAMETRO_URL_SITUACAO,
  situacaoDaUrl,
  TAMANHO_PAGINA_LOCADORAS,
  temFiltroLocadoras,
} from '../listagem/parametros';

interface TextoConfirmacaoProps {
  nome: string;
  consulta: { data: LocadoraPlataformaDetalhe | undefined; isError: boolean; isFetching: boolean; error: unknown };
}

/**
 * Frase da confirmação com o nome e os dois números do detalhe. A falha da releitura vem primeiro: com um detalhe guardado
 * no cache, o número antigo não pode aparecer no lugar do erro. Enquanto o detalhe carrega, mostra o esqueleto.
 */
function TextoConfirmacao({ nome, consulta }: TextoConfirmacaoProps) {
  if (consulta.isError) {
    return (
      <div role="alert" className="flex flex-col gap-1 text-texto-secundario">
        <p className="font-semibold text-erro-texto">{MENSAGEM_LOCADORAS_ERRO_DETALHE}</p>
        <p>{obterMensagemErro(consulta.error)}</p>
      </div>
    );
  }
  // Enquanto a leitura nova não chega, o número antigo não aparece: a confirmação mostra o esqueleto.
  if (consulta.isFetching) return <Esqueleto className="h-4 w-full" />;
  if (consulta.data !== undefined) {
    return (
      <p className="text-texto-secundario">
        {mensagemLocadoraConfirmarTexto(nome, consulta.data.totalReservasAbertas, consulta.data.totalLocacoesAbertas)}
      </p>
    );
  }
  return <Esqueleto className="h-4 w-full" />;
}

/**
 * Locadoras da plataforma (administrador geral; redesign de 11/12/2026). Lista paginada com busca (nome ou CNPJ) e o filtro
 * Todas, Ativas e Desativadas. O nome da locadora abre o detalhe num painel ao lado da lista (também aberto por
 * `?locadora=ID`). Desativar pede confirmação que mostra as reservas e as locações em andamento; reativar é direto, no
 * painel. Só a empresa operadora chega aqui (a rota e o servidor conferem).
 */
export default function LocadorasPlataformaPagina() {
  useTituloDocumento(MENSAGEM_PLATAFORMA_TITULO_LOCADORAS);
  const aviso = useAviso();
  const [parametrosUrl, definirParametrosUrl] = useSearchParams();
  const idDetalhe = idLocadoraDaUrl(parametrosUrl.get(PARAMETRO_URL_LOCADORA));

  const [pagina, setPagina] = useState(1);
  const [busca, setBusca] = useState('');
  /** Filtro inicial lido do endereço (`?situacao=`); depois disso, quem manda é o filtro da tela. */
  const [situacao, setSituacao] = useState<SituacaoFiltroLocadora>(() =>
    situacaoDaUrl(parametrosUrl.get(PARAMETRO_URL_SITUACAO)),
  );
  /**
   * Busca que vai para a consulta. Digitar espera a pausa (uma consulta por pausa, não por tecla). Trocar a situação leva a
   * busca da tela para a consulta na hora: nenhuma consulta sai com a busca antiga.
   */
  const [buscaConsulta, setBuscaConsulta] = useState('');
  useEffect(() => {
    if (buscaConsulta === busca) return undefined;
    const temporizador = window.setTimeout(() => setBuscaConsulta(busca), ATRASO_BUSCA_LOCADORAS_MS);
    return () => window.clearTimeout(temporizador);
  }, [busca, buscaConsulta]);

  /**
   * Situação vista no endereço na última renderização. Quando ela MUDA e o parâmetro está presente (voltar no histórico,
   * abrir por link), a tela segue o endereço: o filtro vai para o valor dele, volta à página 1 e a consulta leva a busca da
   * tela. Parâmetro ausente não mexe no filtro. Feito durante o render, como estado derivado; sem efeito, sem laço.
   */
  const valorSituacaoUrl = parametrosUrl.get(PARAMETRO_URL_SITUACAO);
  const [situacaoVista, setSituacaoVista] = useState(valorSituacaoUrl);
  if (valorSituacaoUrl !== situacaoVista) {
    setSituacaoVista(valorSituacaoUrl);
    if (valorSituacaoUrl !== null) {
      setSituacao(situacaoDaUrl(valorSituacaoUrl));
      setBuscaConsulta(busca);
      setPagina(1);
    }
  }

  const consulta = useLocadorasPlataforma(montarFiltroLocadoras(pagina, buscaConsulta, situacao));
  const dados = consulta.data;
  const alterarSituacao = useAlterarSituacaoLocadora();
  /** Título da página: destino do foco quando o botão da ação saiu da tela. */
  const refTitulo = useRef<HTMLHeadingElement>(null);
  const { registrarGatilho, concluirAcao, focarTitulo } = useFocoAposAcaoDeLinha(refTitulo, dados, consulta.isFetching);
  /** Entrada pelo link "Ver locadoras" da visão geral: o foco vai ao título (a entrada pelo menu ou pelo endereço não muda). */
  const { state: estadoEntrada } = useLocation();
  const vindoDaVisao = typeof estadoEntrada === 'object' && estadoEntrada !== null && (estadoEntrada as { origemVisao?: unknown }).origemVisao === true;
  useEffect(() => {
    if (vindoDaVisao) refTitulo.current?.focus();
  }, [vindoDaVisao]);
  const detalheGaveta = useDetalheLocadoraPlataforma(idDetalhe);

  /** Locadora cuja desativação está na confirmação (vinda do painel de detalhe). */
  const [alvoDesativar, setAlvoDesativar] = useState<LocadoraPlataforma | null>(null);
  const detalheConfirmacao = useDetalheLocadoraParaConfirmacao(alvoDesativar?.idEmpresa ?? null);

  /** Botão Detalhes que abriu o painel: recebe o foco de volta quando o painel fecha. */
  const refGatilhoGaveta = useRef<HTMLElement | null>(null);
  /**
   * Fechamento pelo botão Fechar do painel: guarda o botão Detalhes que abriu (ou null, se o painel abriu pelo endereço),
   * para devolver o foco depois que o painel sair da tela.
   */
  const devolverFocoAoFecharPainel = useRef<{ gatilho: HTMLElement | null } | null>(null);
  /** Ação concluída a partir de um diálogo (confirmação ou painel): a decisão do foco espera o diálogo fechar. */
  const concluirAoFecharDialogo = useRef(false);

  // Página além da última (ex.: a última locadora saiu da lista pelo filtro): volta para a última que existe. Feito durante
  // o render, como o React indica para estado derivado; não há efeito nem laço, pois a página passa a caber.
  if (dados !== undefined) {
    const ultimaPagina = Math.max(1, Math.ceil(dados.total / TAMANHO_PAGINA_LOCADORAS));
    if (pagina > ultimaPagina) setPagina(ultimaPagina);
  }

  // Ação concluída a partir de um diálogo: quando a confirmação e o painel já fecharam, decide o foco (o gatilho pode ter saído).
  useEffect(() => {
    if (!concluirAoFecharDialogo.current || alvoDesativar !== null || idDetalhe !== null) return;
    concluirAoFecharDialogo.current = false;
    concluirAcao();
  }, [alvoDesativar, idDetalhe, concluirAcao]);

  // Locadora com número inválido no endereço (zero, zero à esquerda, acima do teto ou texto) sai do endereço numa troca só,
  // com replace. Esse id nunca vira pedido de detalhe.
  const valorLocadoraUrl = parametrosUrl.get(PARAMETRO_URL_LOCADORA);
  useEffect(() => {
    if (valorLocadoraUrl === null || ehNumeroDoEndereco(valorLocadoraUrl)) return;
    definirParametrosUrl(
      (anterior) => {
        const proximo = new URLSearchParams(anterior);
        proximo.delete(PARAMETRO_URL_LOCADORA);
        return proximo;
      },
      { replace: true },
    );
  }, [valorLocadoraUrl, definirParametrosUrl]);

  // Painel fechado pelo botão Fechar: o foco volta ao botão Detalhes (se ainda está na tela), senão ao título. Sem botão
  // de origem (aberto pelo endereço), o foco vai direto ao título, que é onde ele se perderia.
  useEffect(() => {
    if (idDetalhe !== null || devolverFocoAoFecharPainel.current === null) return;
    const { gatilho } = devolverFocoAoFecharPainel.current;
    devolverFocoAoFecharPainel.current = null;
    if (gatilho !== null && gatilho.isConnected) gatilho.focus();
    else focarTitulo();
  }, [idDetalhe, focarTitulo]);

  function alterarBusca(valor: string) {
    setBusca(valor);
    setPagina(1);
  }

  /**
   * Trocar a situação não espera a pausa da busca: a consulta já sai com a busca que está na tela. O parâmetro `situacao`
   * sai do endereço, para o endereço nunca dizer uma situação diferente da tela. A troca substitui a entrada do histórico
   * (não cria uma nova): Voltar sai da tela, em vez de voltar a um endereço com outra situação.
   */
  function alterarSituacaoFiltro(nova: SituacaoFiltroLocadora) {
    setSituacao(nova);
    setBuscaConsulta(busca);
    setPagina(1);
    if (parametrosUrl.has(PARAMETRO_URL_SITUACAO)) {
      definirParametrosUrl(
        (anterior) => {
          const proximo = new URLSearchParams(anterior);
          proximo.delete(PARAMETRO_URL_SITUACAO);
          return proximo;
        },
        { replace: true },
      );
    }
  }

  function abrirDetalhes(locadora: LocadoraPlataforma, gatilho: HTMLElement) {
    refGatilhoGaveta.current = gatilho;
    definirParametrosUrl((anterior) => {
      const proximo = new URLSearchParams(anterior);
      proximo.set(PARAMETRO_URL_LOCADORA, String(locadora.idEmpresa));
      return proximo;
    });
  }

  /** Tira o painel da URL. O gatilho guardado só vale para o painel que acabou de fechar (ele já leu o botão ao abrir). */
  function fecharGaveta() {
    refGatilhoGaveta.current = null;
    definirParametrosUrl((anterior) => {
      const proximo = new URLSearchParams(anterior);
      proximo.delete(PARAMETRO_URL_LOCADORA);
      return proximo;
    });
  }

  /** Fechamento pelo botão Fechar do painel: o foco volta ao botão Detalhes que o abriu (ver o efeito acima). */
  function aoFecharGaveta() {
    devolverFocoAoFecharPainel.current = { gatilho: refGatilhoGaveta.current };
    fecharGaveta();
  }

  /** Pede a desativação: abre a confirmação. O botão que pediu fica registrado para o foco depois da ação. */
  function pedirDesativacao(locadora: LocadoraPlataforma, gatilho: HTMLElement) {
    registrarGatilho(gatilho);
    setAlvoDesativar(locadora);
  }

  function confirmarDesativacao() {
    const alvo = alvoDesativar;
    if (alvo === null) return;
    alterarSituacao.mutate(
      { idEmpresa: alvo.idEmpresa, ativo: false },
      {
        onSuccess: () => {
          aviso.sucesso(MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA);
          if (idDetalhe === alvo.idEmpresa) fecharGaveta();
          concluirAoFecharDialogo.current = true;
          setAlvoDesativar(null);
        },
        onError: (erro) => {
          setAlvoDesativar(null);
          aviso.erro(obterMensagemErro(erro));
        },
      },
    );
  }

  /** Reativa direto, sem confirmação. Com o painel aberto, ele fecha e o foco decide depois (o botão dele sai da tela). */
  function reativar(locadora: LocadoraPlataforma, gatilho: HTMLElement) {
    registrarGatilho(gatilho);
    alterarSituacao.mutate(
      { idEmpresa: locadora.idEmpresa, ativo: true },
      {
        onSuccess: () => {
          aviso.sucesso(MENSAGEM_LOCADORAS_SUCESSO_REATIVADA);
          if (idDetalhe === locadora.idEmpresa) {
            fecharGaveta();
            concluirAoFecharDialogo.current = true;
          } else {
            concluirAcao();
          }
        },
        onError: (erro) => aviso.erro(obterMensagemErro(erro)),
      },
    );
  }

  const idEmAndamento = alterarSituacao.isPending ? (alterarSituacao.variables?.idEmpresa ?? null) : null;
  const gavetaOcupada = idDetalhe !== null && idEmAndamento === idDetalhe;
  const filtrado = temFiltroLocadoras(busca, situacao);
  /** Desativar só libera quando a leitura da confirmação chegou, não está sendo refeita e não falhou. */
  const confirmacaoPronta =
    detalheConfirmacao.data !== undefined && !detalheConfirmacao.isFetching && !detalheConfirmacao.isError;

  /**
   * Total e ativas do cabeçalho: o bloco "Agora" da visão geral (uma chamada, sem busca nem situação). O total é a soma das
   * duas contagens (toda locadora é ativa ou desativada). Sem o dado, ou com erro na leitura, o bloco não aparece.
   */
  const visaoAgora = useVisaoGeralPlataforma({});
  const agora = visaoAgora.isError ? undefined : visaoAgora.data?.agora;
  // Os dois números precisam vir como número: um campo faltando não vira NaN nem "undefined" na tela.
  const agoraPlataforma =
    typeof agora?.locadorasAtivas === 'number' && typeof agora.locadorasDesativadas === 'number' ? agora : undefined;
  const totalPlataforma =
    agoraPlataforma !== undefined ? agoraPlataforma.locadorasAtivas + agoraPlataforma.locadorasDesativadas : undefined;
  /** Contagem à direita do título (ponta do cabeçalho, como o desenho PlLocadoras). Sem o dado, nada aparece. */
  const contagem =
    agoraPlataforma !== undefined && totalPlataforma !== undefined ? (
      <p className="flex items-baseline gap-2 text-corpo text-texto-secundario">
        <span className="text-titulo-secao tabular-nums text-preto">{formatarNumero(totalPlataforma)}</span>
        <span>{mensagemLocadorasCabecalhoTexto(totalPlataforma, agoraPlataforma.locadorasAtivas)}</span>
      </p>
    ) : undefined;

  return (
    <ConteudoBackOffice>
      <CabecalhoPaginaBackOffice
        titulo={MENSAGEM_PLATAFORMA_TITULO_LOCADORAS}
        refTitulo={refTitulo}
        descricao={MENSAGEM_PLATAFORMA_DESCRICAO_LOCADORAS}
        acoes={contagem}
      />

      <div className={`grid gap-7 ${idDetalhe !== null ? 'xl:grid-cols-[minmax(0,1fr)_theme(spacing.coluna-painel-locadora)]' : ''}`}>
        <div className="flex min-w-0 flex-col gap-5">
          <FiltrosLocadoras
            busca={busca}
            aoMudarBusca={alterarBusca}
            situacao={situacao}
            aoMudarSituacao={alterarSituacaoFiltro}
          />

          <section className="overflow-hidden rounded-painel border border-linha bg-branco">
            {consulta.isError && !dados ? (
              <EstadoErro
                titulo={MENSAGEM_LOCADORAS_ERRO_LISTA}
                mensagem={obterMensagemErro(consulta.error)}
                aoTentarNovamente={() => void consulta.refetch()}
                tentando={consulta.isFetching}
              />
            ) : (
              <>
                <TabelaLocadoras
                  itens={dados?.itens ?? []}
                  carregando={consulta.isPending}
                  idSelecionado={idDetalhe}
                  aoDetalhes={abrirDetalhes}
                  vazio={<EstadoVazio titulo={filtrado ? MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO : MENSAGEM_LOCADORAS_VAZIO} />}
                />
                {dados && (
                  <div className="border-t border-linha">
                    <Paginacao
                      pagina={dados.pagina}
                      tamanhoPagina={dados.tamanhoPagina}
                      total={dados.total}
                      aoMudarPagina={setPagina}
                      desabilitada={consulta.isFetching}
                      rotuloItens={mensagemLocadorasRodapeItens(dados.total)}
                      variante="textual"
                    />
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {idDetalhe !== null && (
          <GavetaDetalheLocadora
            consulta={detalheGaveta}
            ocupado={gavetaOcupada}
            aoFechar={aoFecharGaveta}
            aoDesativar={pedirDesativacao}
            aoReativar={reativar}
          />
        )}
      </div>

      <Modal
        aberto={alvoDesativar !== null}
        aoFechar={() => {
          if (!alterarSituacao.isPending) setAlvoDesativar(null);
        }}
        titulo={MENSAGEM_LOCADORAS_CONFIRMAR_TITULO}
        tamanho="pequeno"
        fecharAoClicarFora={!alterarSituacao.isPending}
        rodape={
          <>
            <Botao variante="contorno" onClick={() => setAlvoDesativar(null)} disabled={alterarSituacao.isPending}>
              {MENSAGEM_PLATAFORMA_BOTAO_CANCELAR}
            </Botao>
            <Botao
              variante="perigo"
              onClick={() => {
                if (confirmacaoPronta) confirmarDesativacao();
              }}
              carregando={alterarSituacao.isPending || detalheConfirmacao.isFetching}
              aria-disabled={!confirmacaoPronta || undefined}
              className={confirmacaoPronta ? '' : 'cursor-not-allowed opacity-60'}
            >
              {MENSAGEM_PLATAFORMA_ACAO_DESATIVAR}
            </Botao>
          </>
        }
      >
        {alvoDesativar !== null && (
          // Região de anúncio desde a abertura: vazia enquanto o detalhe carrega (o esqueleto é oculto), e o texto com os
          // números entra no mesmo nó quando chega, para o leitor de tela anunciá-lo.
          <div aria-live="polite" aria-atomic="true">
            <TextoConfirmacao nome={alvoDesativar.nomeFantasia} consulta={detalheConfirmacao} />
          </div>
        )}
      </Modal>
    </ConteudoBackOffice>
  );
}
