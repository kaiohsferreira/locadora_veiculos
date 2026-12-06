import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Botao, BotaoLink, EstadoErro, Esqueleto, Etiqueta, Icone, useAviso } from '@/components/ui';
import { TrilhaBackOffice } from '@/components/TrilhaBackOffice';
import { useAlterarStatusSinistro, useHistoricoSinistro, useSincronizarSinistro, useSinistro } from '@/features/seguros/hooks/useSinistro';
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
  SINISTRO_SUBTITULO,
  SINISTRO_SUCESSO_ETAPA,
  SINISTRO_SUCESSO_SINCRONIZAR,
  SINISTRO_TITULO_DOCUMENTO,
  SINISTRO_TRILHA_BASE,
  SINISTRO_VOLTAR_SEGUROS,
  textoTituloSinistro,
} from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import { ROTULO_STATUS_SINISTRO } from '@/types/enums';

const STATUS_NAO_ENCONTRADO = 404;
const ID_AVISO_ENCERRADO = 'sinistro-encerrado-aviso';

function Carregando() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Esqueleto className="h-10 w-72" />
      <Esqueleto className="h-20 w-full rounded-cartao" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Esqueleto className="h-72 w-full rounded-cartao xl:col-span-4" />
        <Esqueleto className="h-72 w-full rounded-cartao xl:col-span-8" />
      </div>
    </div>
  );
}

/**
 * P9-FE-02 · Detalhe do sinistro (RF-43), no back office, desenho 07_back_office_detalhe_do_sinistro. Trilha, título com o
 * status ao lado, faixa com veículo, seguradora, protocolo e locação, "Progresso da Regulação" com as quatro etapas (autor,
 * observação e data; a etapa que ainda não aconteceu traz a frase dela), cartão da cobertura contratada (só cobertura e
 * vigência), dados da ocorrência (com a pílula "Sinistro: {tipo}"), valor total do prejuízo (com a nota de valor estimado) e
 * o histórico de atualizações. "Atualizar Etapa do Sinistro" muda o status pelos caminhos permitidos, com observação;
 * "Atualizar com a seguradora" grava as mudanças informadas por ela. Para a equipe da plataforma (só consulta), a tela fica em
 * leitura: somem Sincronizar, Atualizar etapa, o texto de encerrado e a janela de atualização; o resto fica.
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
      <div className="flex flex-col items-center gap-4 rounded-cartao bg-branco p-8 text-center shadow-cartao">
        <Icone nome="search_off" tamanho={48} className="text-texto-suave" />
        <h1 className="text-secao text-navy">{SINISTRO_NAO_ENCONTRADO_TITULO}</h1>
        <p className="text-corpo text-texto-suave">{SINISTRO_NAO_ENCONTRADO_TEXTO}</p>
        <BotaoLink to={CAMINHOS.seguros} variante="contorno">
          {SINISTRO_VOLTAR_SEGUROS}
        </BotaoLink>
      </div>
    );
  }

  // Falha de atualização em segundo plano não troca a tela por erro quando já há dados em tela.
  if (consulta.isError && sinistro === undefined) {
    return <EstadoErro mensagem={obterMensagemErro(consulta.error)} aoTentarNovamente={() => void consulta.refetch()} tentando={consulta.isFetching} />;
  }

  if (sinistro === undefined) return <Carregando />;

  const registros = historico.data ?? [];
  const opcoes = proximosStatus(sinistro.status);
  const codigo = codigoSinistro(sinistro);
  const titulo = textoTituloSinistro(codigo);

  function sincronizar() {
    sincronizacao.mutate(undefined, {
      onSuccess: () => aviso.sucesso(SINISTRO_SUCESSO_SINCRONIZAR),
      onError: (erro) => aviso.erro(obterMensagemErro(erro)),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2">
          <TrilhaBackOffice itens={[...SINISTRO_TRILHA_BASE, titulo]} tom="oficina" />
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-titulo-documentos font-bold text-texto-desenho">{titulo}</h1>
            <Etiqueta status={sinistro.status} rotulo={ROTULO_STATUS_SINISTRO[sinistro.status]} />
          </div>
          <p className="max-w-3xl text-corpo-denso text-texto-apoio">{SINISTRO_SUBTITULO}</p>
        </div>
        {/* Coluna da direita: não encolhe (o texto do encerrado fica numa linha quando couber), e o texto vai abaixo dos botões. */}
        {!somenteConsulta && (
        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {sinistro.idSeguro !== null && (
              <Botao variante="contorno" icone="cloud_sync" carregando={sincronizacao.isPending} onClick={sincronizar}>
                {SINISTRO_BOTAO_SINCRONIZAR}
              </Botao>
            )}
            <Botao
              icone="cached"
              disabled={opcoes.length === 0}
              aria-describedby={opcoes.length === 0 ? ID_AVISO_ENCERRADO : undefined}
              onClick={() => {
                alteracao.reset();
                setJanelaAberta(true);
              }}
            >
              {SINISTRO_BOTAO_ATUALIZAR_ETAPA}
            </Botao>
          </div>
          {opcoes.length === 0 && (
            <p id={ID_AVISO_ENCERRADO} className="text-corpo-denso text-texto-suave">
              {SINISTRO_ENCERRADO}
            </p>
          )}
        </div>
        )}
      </header>

      {sinistro.avisoSeguradora && (
        <output className="flex items-center gap-2 rounded-lg bg-status-pendente-fundo p-3 text-corpo-denso text-status-pendente">
          <Icone nome="warning" tamanho={18} />
          {sinistro.avisoSeguradora}
        </output>
      )}

      <FaixaSinistro sinistro={sinistro} />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-4">
          <ProgressoRegulacao etapas={montarEtapas(sinistro.status, registros)} />
          <CoberturaContratada idSeguro={sinistro.idSeguro} />
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-8">
          <DadosOcorrencia sinistro={sinistro} />
          <ValorPrejuizo sinistro={sinistro} />
          {historico.isError && historico.data === undefined ? (
            <EstadoErro mensagem={obterMensagemErro(historico.error)} aoTentarNovamente={() => void historico.refetch()} tentando={historico.isFetching} />
          ) : historico.data === undefined ? (
            <Esqueleto className="h-40 w-full rounded-cartao" />
          ) : (
            <HistoricoAtualizacoes registros={historicoMaisRecentePrimeiro(registros)} />
          )}
        </div>
      </div>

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
    </div>
  );
}
