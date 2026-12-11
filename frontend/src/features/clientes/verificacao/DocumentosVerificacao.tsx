import { Botao, Esqueleto, Icone } from '@/components/ui';
import { formatarTamanhoArquivo } from '@/lib/formatters';
import {
  MENSAGEM_VERIFICACAO_DOCS_ERRO,
  MENSAGEM_VERIFICACAO_DOC_ABRIR,
  MENSAGEM_VERIFICACAO_DOC_BAIXAR_PDF,
  MENSAGEM_VERIFICACAO_DOC_SEM_ENVIO,
  MENSAGEM_VERIFICACAO_DOC_SEM_LINK,
  MENSAGEM_VERIFICACAO_SECAO_DOCUMENTOS,
  MENSAGEM_VERIFICACAO_TENTAR_NOVAMENTE,
  mensagemVerificacaoAbrirDocumento,
  mensagemVerificacaoEnviadoEm,
} from '@/lib/mensagens';
import type { DocumentoVerificacao } from '@/types/verificacaoCadastros';
import {
  documentoDoTipo,
  ORDEM_DOCUMENTOS_VERIFICACAO,
  rotuloTipoDocumentoVerificacao,
  situacaoVisualDocumento,
  type SituacaoVisualDocumento,
} from './regras';

/** Situação da consulta dos documentos no painel. */
export type EstadoConsultaDocumentos =
  | { situacao: 'carregando' }
  | { situacao: 'erro' }
  | { situacao: 'ok'; documentos: readonly DocumentoVerificacao[] };

export interface DocumentosVerificacaoProps {
  estado: EstadoConsultaDocumentos;
  aoTentarNovamente: () => void;
}

/**
 * Documentos do cliente no painel (tela 18, protótipo): um cartão por tipo, na ordem da tela. Cada cartão mostra o nome do
 * tipo, o arquivo, o tamanho e a data de envio, e um botão para abrir (imagem, em nova aba) ou baixar (PDF). Item sem link
 * aparece sem botão. A pré-visualização embutida saiu do protótipo. O link não sai do painel: a consulta não fica em cache.
 */
export function DocumentosVerificacao({ estado, aoTentarNovamente }: DocumentosVerificacaoProps) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-subtitulo text-preto">{MENSAGEM_VERIFICACAO_SECAO_DOCUMENTOS}</h3>

      {estado.situacao === 'carregando' && (
        <div className="flex flex-col gap-3">
          <Esqueleto className="h-20 w-full" />
          <Esqueleto className="h-20 w-full" />
        </div>
      )}

      {estado.situacao === 'erro' && (
        <div role="alert" className="flex flex-col items-start gap-2 rounded-bloco border border-erro-texto bg-erro-fundo p-4">
          <p className="text-corpo-denso text-erro-texto">{MENSAGEM_VERIFICACAO_DOCS_ERRO}</p>
          <Botao variante="contorno" tamanho="pequeno" icone="refresh" onClick={aoTentarNovamente}>
            {MENSAGEM_VERIFICACAO_TENTAR_NOVAMENTE}
          </Botao>
        </div>
      )}

      {estado.situacao === 'ok' &&
        ORDEM_DOCUMENTOS_VERIFICACAO.map((tipo) => (
          <CartaoDocumentoVerificacao
            key={tipo}
            rotulo={rotuloTipoDocumentoVerificacao(tipo)}
            documento={documentoDoTipo(estado.documentos, tipo)}
          />
        ))}
    </section>
  );
}

interface CartaoDocumentoVerificacaoProps {
  rotulo: string;
  documento: DocumentoVerificacao | undefined;
}

/** Um documento (protótipo, cartão cinza): nome do tipo, arquivo, tamanho, data de envio e o botão de abrir ou baixar. */
function CartaoDocumentoVerificacao({ rotulo, documento }: CartaoDocumentoVerificacaoProps) {
  if (documento === undefined) {
    return (
      <article className="flex flex-col gap-1 rounded-bloco bg-cinza-claro p-4">
        <p className="font-semibold text-preto">{rotulo}</p>
        <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_VERIFICACAO_DOC_SEM_ENVIO}</p>
      </article>
    );
  }

  const situacao: SituacaoVisualDocumento = situacaoVisualDocumento(documento);
  const url = documento.url ?? null;
  const enderecoArquivo = `${documento.nomeArquivo}, ${formatarTamanhoArquivo(documento.tamanhoBytes)}. ${mensagemVerificacaoEnviadoEm(documento.dataEnvio)}`;

  return (
    <article className="flex flex-wrap items-center justify-between gap-3 rounded-bloco bg-cinza-claro p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold text-preto">{rotulo}</p>
        <p className="break-words text-corpo-denso text-texto-secundario">{enderecoArquivo}</p>
        {situacao === 'sem-link' && <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_VERIFICACAO_DOC_SEM_LINK}</p>}
      </div>

      {url !== null && situacao === 'imagem' && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={mensagemVerificacaoAbrirDocumento(rotulo)}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-controle border-[1.5px] border-preto bg-branco px-4 text-corpo-denso font-semibold text-preto hover:bg-preto hover:text-branco focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento"
        >
          {MENSAGEM_VERIFICACAO_DOC_ABRIR}
        </a>
      )}

      {url !== null && situacao === 'pdf' && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={mensagemVerificacaoAbrirDocumento(rotulo)}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-controle border-[1.5px] border-preto bg-branco px-4 text-corpo-denso font-semibold text-preto hover:bg-preto hover:text-branco focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento"
        >
          <Icone nome="picture_as_pdf" tamanho={18} />
          {MENSAGEM_VERIFICACAO_DOC_BAIXAR_PDF}
        </a>
      )}
    </article>
  );
}
