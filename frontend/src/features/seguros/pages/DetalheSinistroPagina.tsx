import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ConteudoBackOffice } from '@/components/backoffice';
import { TrilhaBackOffice } from '@/components/TrilhaBackOffice';
import { Botao, EstadoErro, Esqueleto, Etiqueta, FaixaDestaque, Icone, LinkAcao, useAviso } from '@/components/ui';
import { useAlterarStatusSinistro, useHistoricoSinistro, useSincronizarSinistro, useSinistro } from '@/features/seguros/hooks/useSinistro';
import { TOM_STATUS_SINISTRO } from '@/features/seguros/regras/tomSinistro';
import {
  codigoSinistro,
  deveAvisarErroForaDaJanela,
  historicoMaisRecentePrimeiro,
  janelaEtapaVisivel,
  lerIdSinistro,
  montarEtapas,
  proximosStatus,
} from '@/features/seguros/regras/regrasSinistro';
import { JanelaAtualizarEtapa } from '@/features/seguros/sinistro/JanelaAtualizarEtapa';
import {
  CoberturaContratada,
  DadosOcorrencia,
  FaixaSinistro,
  HistoricoAtualizacoes,
  ProgressoRegulacao,
  ValorPrejuizo,
} from '@/features/seguros/sinistro/PainelSinistro';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import {
  SINISTRO_BOTAO_ATUALIZAR_ETAPA,
  SINISTRO_BOTAO_SINCRONIZAR,
  SINISTRO_ENCERRADO,
  SINISTRO_NAO_ENCONTRADO_TEXTO,
  SINISTRO_NAO_ENCONTRADO_TITULO,
  SINISTRO_ROTULO_TRILHA,
  SINISTRO_SUBTITULO,
  SINISTRO_SUCESSO_ETAPA,
  SINISTRO_SUCESSO_SINCRONIZAR,
  SINISTRO_TITULO_DOCUMENTO,
  SINISTRO_TRILHA_BASE,
  SINISTRO_VOLTAR_PARA_SEGUROS,
  textoTituloSinistro,
} from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import { ROTULO_STATUS_SINISTRO } from '@/types/enums';

const STATUS_NAO_ENCONTRADO = 404;
const ID_AVISO_ENCERRADO = 'sinistro-encerrado-aviso';

/** Classe do bloco de largura da página dentro da faixa preta (mesmo recuo da faixa; o conteúdo centraliza até 1440 px). */
const CLASSE_FAIXA_ESCURA = 'bg-preto px-margem-pagina pb-7 text-branco';

/** Carregamento: esqueletos no formato da página (faixa de títulos, dados e colunas). */
function Carregando() {
  return (
    <ConteudoBackOffice>
      <div className="flex flex-col gap-6" aria-busy="true">
        <Esqueleto className="h-10 w-72" />
        <Esqueleto className="h-20 w-full rounded-painel" />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Esqueleto className="h-72 w-full rounded-painel xl:col-span-4" />
          <Esqueleto className="h-72 w-full rounded-painel xl:col-span-8" />
        </div>
      </div>
    </ConteudoBackOffice>
  );
}

/**
 * P9-FE-02 · Detalhe do sinistro (RF-43), protótipo BoSinistro. Faixa preta com a trilha, o título e a situação na mesma
 * linha, a frase de apoio e as ações ("Atualizar com a seguradora" e "Atualizar etapa do sinistro"); logo abaixo, a barra de
 * progresso da regulação com as quatro etapas e a faixa de dados (veículo, seguradora, protocolo e locação). No corpo, em duas
 * colunas: a ocorrência e o histórico de atualizações; o demonstrativo do prejuízo e a cobertura contratada. "Atualizar etapa"
 * muda o status pelos caminhos permitidos, com observação; "Atualizar com a seguradora" grava as mudanças informadas por ela.
 * Para a equipe da plataforma (só consulta), a tela fica em leitura: somem as ações da faixa, a janela de atualização e o texto
 * de encerrado; o resto fica.
 *
 * Fora do desenho por não existirem no sistema: busca rápida e pátio do topo, "Exportar Laudo Técnico", "Contatar
 * Seguradora", dados do condutor e da CNH, chassi, boletim de ocorrência, fotos da perícia, franquia, cobertura de terceiros,
 * carro reserva, central de sinistro 24h, composição dos custos, a caixa de nota livre (cada atualização registrada aqui é uma
 * mudança de etapa) e a classificação "parcial com remoção" (pede dado novo no servidor). A frase das etapas pendentes, a
 * pílula do tipo e o texto do valor estimado entraram por ordem do dono em 30/11/2026 (N6, N7 e N8).
 */
export default function DetalheSinistroPagina() {
  useTituloDocumento(SINISTRO_TITULO_DOCUMENTO);
  /** Equipe da plataforma (só consulta): a tela abre só para leitura, sem os botões e a janela de gravação. */
  const { somenteConsulta } = usePermissoes();
  const { sinistroId } = useParams<'sinistroId'>();
  const idSinistro = lerIdSinistro(sinistroId);
  const aviso = useAviso();

  const consulta = useSinistro(idSinistro);
  const historico = useHistoricoSinistro(idSinistro);
  const alteracao = useAlterarStatusSinistro(idSinistro ?? 0);
  const sincronizacao = useSincronizarSinistro(idSinistro ?? 0);
  const [janelaAberta, setJanelaAberta] = useState(false);
  const sinistro = consulta.data;
  const janelaVisivel = janelaEtapaVisivel(janelaAberta, sinistro === undefined ? [] : proximosStatus(sinistro.status));
  const { error: erroAlteracao, reset: limparAlteracao } = alteracao;

  const erroFicouForaDaJanela = deveAvisarErroForaDaJanela(erroAlteracao, janelaVisivel);
  // Ajuste de estado durante o render (padrão do React): a janela aberta sem opções fecha antes da tela ser pintada.
  if (erroFicouForaDaJanela && janelaAberta) setJanelaAberta(false);

  /**
   * Um erro de "Atualizar etapa" que chega com a janela fora da tela (ex.: outra pessoa encerrou o sinistro) vai para o aviso
   * da página UMA vez. Deriva do estado (erro e janela), não da ordem em que as consultas voltam. Limpar a mutação evita repetir.
   */
  useEffect(() => {
    if (!erroFicouForaDaJanela) return;
    aviso.erro(obterMensagemErro(erroAlteracao));
    limparAlteracao();
  }, [erroFicouForaDaJanela, erroAlteracao, aviso, limparAlteracao]);

  /** Fechar a janela (X, Cancelar, Esc ou fundo) também descarta o erro dela: um erro já visto não vira aviso depois. */
  function fecharJanela() {
    setJanelaAberta(false);
    limparAlteracao();
  }

  const naoEncontrado = idSinistro === null || (consulta.error instanceof ErroApi && consulta.error.status === STATUS_NAO_ENCONTRADO);

  if (naoEncontrado) {
    return (
      <ConteudoBackOffice>
        <div className="flex flex-col items-center gap-4 rounded-painel border border-linha bg-branco p-8 text-center">
          <Icone nome="search_off" tamanho={48} className="text-texto-secundario" />
          <h1 className="text-titulo-secao text-preto">{SINISTRO_NAO_ENCONTRADO_TITULO}</h1>
          <p className="text-corpo text-texto-secundario">{SINISTRO_NAO_ENCONTRADO_TEXTO}</p>
          <LinkAcao to={CAMINHOS.seguros}>{SINISTRO_VOLTAR_PARA_SEGUROS}</LinkAcao>
        </div>
      </ConteudoBackOffice>
    );
  }

  // Falha de atualização em segundo plano não troca a tela por erro quando já há dados em tela.
  if (consulta.isError && sinistro === undefined) {
    return (
      <ConteudoBackOffice>
        <EstadoErro mensagem={obterMensagemErro(consulta.error)} aoTentarNovamente={() => void consulta.refetch()} tentando={consulta.isFetching} />
      </ConteudoBackOffice>
    );
  }

  if (sinistro === undefined) return <Carregando />;

  const registros = historico.data ?? [];
  const opcoes = proximosStatus(sinistro.status);
  const encerrado = opcoes.length === 0;
  const codigo = codigoSinistro(sinistro);
  const titulo = textoTituloSinistro(codigo);
  const etapas = montarEtapas(sinistro.status, registros);

  function sincronizar() {
    sincronizacao.mutate(undefined, {
      onSuccess: () => aviso.sucesso(SINISTRO_SUCESSO_SINCRONIZAR),
      onError: (erro) => aviso.erro(obterMensagemErro(erro)),
    });
  }

  /** Ações da faixa preta: sincronizar (se houver apólice), atualizar etapa e o texto de encerrado embaixo. */
  const acoes = somenteConsulta ? undefined : (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        {sinistro.idSeguro !== null && (
          <Botao variante="sobrePretoContornado" icone="sync" carregando={sincronizacao.isPending} onClick={sincronizar}>
            {SINISTRO_BOTAO_SINCRONIZAR}
          </Botao>
        )}
        <Botao
          variante="sobrePretoCheio"
          disabled={encerrado}
          aria-describedby={encerrado ? ID_AVISO_ENCERRADO : undefined}
          onClick={() => {
            alteracao.reset();
            setJanelaAberta(true);
          }}
        >
          {SINISTRO_BOTAO_ATUALIZAR_ETAPA}
        </Botao>
      </div>
      {encerrado && (
        <p id={ID_AVISO_ENCERRADO} className="text-corpo-denso text-sobre-preto-secundario">
          {SINISTRO_ENCERRADO}
        </p>
      )}
    </div>
  );

  return (
    <>
      <FaixaDestaque
        titulo={titulo}
        situacaoAoLado
        situacao={<Etiqueta rotulo={ROTULO_STATUS_SINISTRO[sinistro.status]} tom={TOM_STATUS_SINISTRO[sinistro.status]} />}
        trilha={<TrilhaBackOffice itens={[...SINISTRO_TRILHA_BASE, titulo]} tom="sobrePreto" rotulo={SINISTRO_ROTULO_TRILHA} />}
        descricao={SINISTRO_SUBTITULO}
        classeDescricao="max-w-[640px] text-corpo text-sobre-preto-secundario"
        acoes={acoes}
        className="pb-[22px]"
      />

      <div className={CLASSE_FAIXA_ESCURA}>
        <div className="mx-auto flex max-w-[1440px] flex-col gap-[22px]">
          <ProgressoRegulacao etapas={etapas} />
          <FaixaSinistro sinistro={sinistro} />
        </div>
      </div>

      <ConteudoBackOffice>
        {sinistro.avisoSeguradora && (
          <output className="flex items-center gap-2 rounded-bloco bg-situacao-pendente-fundo p-3 text-corpo-denso text-situacao-pendente-texto">
            <Icone nome="warning" tamanho={18} />
            {sinistro.avisoSeguradora}
          </output>
        )}

        <div className="flex flex-wrap items-start gap-x-16 gap-y-9">
          <div className="flex min-w-0 flex-[1.4_1_520px] flex-col gap-8">
            <DadosOcorrencia sinistro={sinistro} />
            {historico.isError && historico.data === undefined ? (
              <EstadoErro mensagem={obterMensagemErro(historico.error)} aoTentarNovamente={() => void historico.refetch()} tentando={historico.isFetching} />
            ) : historico.data === undefined ? (
              <Esqueleto className="h-40 w-full rounded-painel" />
            ) : (
              <HistoricoAtualizacoes registros={historicoMaisRecentePrimeiro(registros)} />
            )}
          </div>

          <aside className="flex min-w-0 flex-[1_1_340px] max-w-[460px] flex-col gap-6">
            <ValorPrejuizo sinistro={sinistro} />
            <CoberturaContratada idSeguro={sinistro.idSeguro} />
            <LinkAcao to={CAMINHOS.seguros} className="self-start">
              <Icone nome="chevron_left" tamanho={16} />
              {SINISTRO_VOLTAR_PARA_SEGUROS}
            </LinkAcao>
          </aside>
        </div>
      </ConteudoBackOffice>

      {!somenteConsulta && (
        <JanelaAtualizarEtapa
          aberta={janelaAberta}
          opcoes={opcoes}
          enviando={alteracao.isPending}
          erro={alteracao.error}
          aoFechar={fecharJanela}
          aoConfirmar={(requisicao) =>
            alteracao.mutate(requisicao, {
              onSuccess: () => {
                setJanelaAberta(false);
                aviso.sucesso(SINISTRO_SUCESSO_ETAPA);
              },
            })
          }
        />
      )}
    </>
  );
}
