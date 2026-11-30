import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Botao, BotaoLink, EstadoErro, Esqueleto, Etiqueta, Icone, useAviso } from '@/components/ui';
import { TrilhaBackOffice } from '@/components/TrilhaBackOffice';
import { useAlterarStatusSinistro, useHistoricoSinistro, useSincronizarSinistro, useSinistro } from '@/features/seguros/hooks/useSinistro';
import {
  codigoSinistro,
  historicoMaisRecentePrimeiro,
  lerIdSinistro,
  montarEtapas,
  proximosStatus,
} from '@/features/seguros/regras/regrasSinistro';
import { JanelaAtualizarEtapa } from '@/features/seguros/sinistro/JanelaAtualizarEtapa';
import { DadosOcorrencia, FaixaSinistro, HistoricoAtualizacoes, ProgressoRegulacao } from '@/features/seguros/sinistro/PainelSinistro';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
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
} from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';

const STATUS_NAO_ENCONTRADO = 404;

function Carregando() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Esqueleto className="h-10 w-72" />
      <Esqueleto className="h-20 w-full rounded-cartao" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Esqueleto className="h-72 w-full rounded-cartao" />
        <Esqueleto className="h-72 w-full rounded-cartao lg:col-span-2" />
      </div>
    </div>
  );
}

/**
 * P9-FE-02 · Detalhe do sinistro (RF-43), no back office, desenho 07_back_office_detalhe_do_sinistro. Trilha, título com o
 * status, faixa com veículo, seguradora, protocolo e locação, "Progresso da Regulação" com as quatro etapas, dados da
 * ocorrência e o histórico de atualizações com o autor e a data de cada mudança. "Atualizar Etapa do Sinistro" muda o
 * status pelos caminhos permitidos, com observação; "Atualizar com a seguradora" grava as mudanças informadas por ela.
 *
 * Fora do desenho por não existirem no sistema: busca rápida e pátio do topo, "Exportar Laudo Técnico", "Contatar
 * Seguradora", dados do condutor e da CNH, boletim de ocorrência, fotos da perícia, dados da cobertura e da franquia,
 * demonstrativo financeiro, central de sinistro 24h e a caixa de nota livre (cada atualização registrada aqui é uma mudança
 * de etapa).
 */
export default function DetalheSinistroPagina() {
  useTituloDocumento(SINISTRO_TITULO_DOCUMENTO);
  const { sinistroId } = useParams<'sinistroId'>();
  const idSinistro = lerIdSinistro(sinistroId);
  const aviso = useAviso();

  const consulta = useSinistro(idSinistro);
  const historico = useHistoricoSinistro(idSinistro);
  const alteracao = useAlterarStatusSinistro(idSinistro ?? 0);
  const sincronizacao = useSincronizarSinistro(idSinistro ?? 0);
  const [janelaAberta, setJanelaAberta] = useState(false);

  const sinistro = consulta.data;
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

  if (consulta.isError) {
    return <EstadoErro mensagem={obterMensagemErro(consulta.error)} aoTentarNovamente={() => void consulta.refetch()} tentando={consulta.isFetching} />;
  }

  if (sinistro === undefined) return <Carregando />;

  const registros = historico.data ?? [];
  const opcoes = proximosStatus(sinistro.status);
  const codigo = codigoSinistro(sinistro.idSinistro);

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
          <TrilhaBackOffice itens={[...SINISTRO_TRILHA_BASE, `Sinistro #${codigo}`]} />
          <h1 className="text-titulo font-bold text-navy">Sinistro #{codigo}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Etiqueta status={sinistro.status} />
          </div>
          <p className="max-w-2xl text-corpo text-texto-suave">{SINISTRO_SUBTITULO}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {sinistro.idSeguro !== null && (
            <Botao variante="contorno" icone="cloud_sync" carregando={sincronizacao.isPending} onClick={sincronizar}>
              {SINISTRO_BOTAO_SINCRONIZAR}
            </Botao>
          )}
          <Botao
            icone="sync"
            disabled={opcoes.length === 0}
            title={opcoes.length === 0 ? SINISTRO_ENCERRADO : undefined}
            onClick={() => {
              alteracao.reset();
              setJanelaAberta(true);
            }}
          >
            {SINISTRO_BOTAO_ATUALIZAR_ETAPA}
          </Botao>
        </div>
      </header>

      {sinistro.avisoSeguradora && (
        <output className="flex items-center gap-2 rounded-lg bg-status-pendente-fundo p-3 text-corpo-denso text-status-pendente">
          <Icone nome="warning" tamanho={18} />
          {sinistro.avisoSeguradora}
        </output>
      )}

      <FaixaSinistro sinistro={sinistro} />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <ProgressoRegulacao etapas={montarEtapas(sinistro.status, registros)} />
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <DadosOcorrencia sinistro={sinistro} />
          {historico.isError ? (
            <EstadoErro mensagem={obterMensagemErro(historico.error)} aoTentarNovamente={() => void historico.refetch()} tentando={historico.isFetching} />
          ) : historico.data === undefined ? (
            <Esqueleto className="h-40 w-full rounded-cartao" />
          ) : (
            <HistoricoAtualizacoes registros={historicoMaisRecentePrimeiro(registros)} />
          )}
        </div>
      </div>

      <JanelaAtualizarEtapa
        aberta={janelaAberta}
        opcoes={opcoes}
        enviando={alteracao.isPending}
        erro={alteracao.error}
        aoFechar={() => setJanelaAberta(false)}
        aoConfirmar={(requisicao) =>
          alteracao.mutate(requisicao, {
            onSuccess: () => {
              setJanelaAberta(false);
              aviso.sucesso(SINISTRO_SUCESSO_ETAPA);
            },
          })
        }
      />
    </div>
  );
}
