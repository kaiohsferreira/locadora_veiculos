import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Botao, Icone } from '@/components/ui';
import {
  ehImagemDocumento,
  estadoCartaoDocumento,
  mensagemRecusaDocumento,
  percentualProgresso,
  type EstadoCartaoDocumento,
  type MotivoRecusaDocumento,
} from '@/lib/documentosCliente';
import {
  MENSAGEM_DOCUMENTO_ERRO_ENVIO,
  MENSAGEM_DOCUMENTO_ENVIADO_HA,
  MENSAGEM_DOCUMENTO_ESCOLHER_ARQUIVO,
  MENSAGEM_DOCUMENTO_PROGRESSO,
  MENSAGEM_DOCUMENTO_SELECIONAR,
  MENSAGEM_DOCUMENTO_SELO_ENVIADO,
  MENSAGEM_DOCUMENTO_SELO_ENVIANDO,
  MENSAGEM_DOCUMENTO_SELO_ERRO,
  MENSAGEM_DOCUMENTO_SELO_SELECIONADO,
  MENSAGEM_DOCUMENTO_SUBSTITUIR,
  MENSAGEM_DOCUMENTO_TENTAR_DE_NOVO,
  MENSAGEM_DOCUMENTO_VAZIO,
} from '@/lib/mensagensCadastro';
import { formatarTamanhoArquivo, formatarTempoDecorrido } from '@/lib/formatters';
import type { DocumentoClienteGravado } from '@/types/documentosCliente';
import { ZonaEnvioArquivo, type SituacaoZonaEnvio } from './estrutura/ZonaEnvioArquivo';

/** Tipos de arquivo que o seletor oferece (sem `capture`: nada de câmera direta). */
const ACCEPT_DOCUMENTO = 'application/pdf,image/jpeg,image/png';

/** Classe comum dos botões do cartão: 44 px de altura de toque, como no protótipo. */
const CLASSE_BOTAO_CARTAO = '!h-11';

export interface CartaoDocumentoProps {
  titulo: string;
  /** Linha de formatos aceitos, como no desenho. */
  formatos: string;
  /** Arquivo escolhido que ainda não subiu (pendente). */
  arquivo: File | null;
  /** Documento já gravado no servidor (sem troca pendente). Sem o link de leitura: a tela não o usa. */
  enviado: DocumentoClienteGravado | null;
  enviando: boolean;
  progresso: number;
  /** O último envio deste tipo falhou. */
  falhou: boolean;
  /** Motivo da última escolha recusada no navegador. */
  recusa: MotivoRecusaDocumento | null;
  desabilitado?: boolean;
  /** Hora de referência para "Enviado há X" (padrão: a hora em que o cartão apareceu). Os testes passam uma data fixa. */
  agora?: Date;
  aoEscolher: (arquivo: File) => void;
  aoTentarNovamente: () => void;
  /** Conteúdo extra embaixo da zona de envio (a faixa da leitura da CNH). Opcional: sem ele, o cartão fica igual. */
  rodape?: ReactNode;
}

interface SeloEstado {
  icone: string;
  texto: string;
  classes: string;
}

/** Selo de estado: fundo e texto dos tokens de situação (cor nunca é o único sinal: o selo tem texto e ícone). */
const SELOS: Readonly<Record<Exclude<EstadoCartaoDocumento, 'vazio'>, SeloEstado>> = {
  selecionado: {
    icone: 'task_alt',
    texto: MENSAGEM_DOCUMENTO_SELO_SELECIONADO,
    classes: 'bg-situacao-neutra-fundo text-situacao-neutra-texto',
  },
  enviando: {
    icone: 'sync',
    texto: MENSAGEM_DOCUMENTO_SELO_ENVIANDO,
    classes: 'bg-situacao-pendente-fundo text-situacao-pendente-texto',
  },
  enviado: {
    icone: 'check_circle',
    texto: MENSAGEM_DOCUMENTO_SELO_ENVIADO,
    classes: 'bg-situacao-disponivel-fundo text-situacao-disponivel-texto',
  },
  erro: {
    icone: 'error',
    texto: MENSAGEM_DOCUMENTO_SELO_ERRO,
    classes: 'bg-erro-fundo text-erro-texto',
  },
};

/** Situação da zona de envio para cada estado do cartão: enviado fica verde, erro fica vermelho, o resto tracejado. */
const ZONA_POR_ESTADO: Readonly<Record<EstadoCartaoDocumento, SituacaoZonaEnvio>> = {
  vazio: 'vazia',
  selecionado: 'vazia',
  enviando: 'vazia',
  enviado: 'enviada',
  erro: 'erro',
};

/** Ícone do arquivo pelo tipo: imagem ou PDF (sem prévia). */
function iconeDoArquivo(tipo: string): string {
  return ehImagemDocumento(tipo) ? 'image' : 'picture_as_pdf';
}

export interface AreaPreviaProps {
  /** Link temporário do navegador da imagem escolhida, ou null (PDF, ou arquivo ainda não escolhido). */
  previa: string | null;
  tipoConteudo: string;
}

/** Área da prévia: a imagem escolhida, ou o ícone do arquivo quando não há prévia (PDF). */
export function AreaPrevia({ previa, tipoConteudo }: AreaPreviaProps) {
  return (
    <div className="flex h-40 w-full items-center justify-center overflow-hidden rounded-bloco bg-cinza-claro">
      {previa !== null ? (
        <img src={previa} alt="" className="h-full w-full object-contain" />
      ) : (
        <Icone nome={iconeDoArquivo(tipoConteudo)} tamanho={48} className="text-texto-secundario" />
      )}
    </div>
  );
}

/**
 * Cartão de um documento do cliente (CNH ou comprovante), dentro de uma `ZonaEnvioArquivo` (`.up2` do protótipo).
 * Mostra o título, o estado com texto e ícone, o nome e tamanho do arquivo, a prévia de imagem (só do arquivo escolhido
 * na memória; o link do servidor nunca é usado como prévia) e o botão de escolher, trocar ou tentar de novo.
 * O seletor de arquivo abre pelo botão. Sem arrastar e soltar.
 */
export function CartaoDocumento({
  titulo,
  formatos,
  arquivo,
  enviado,
  enviando,
  progresso,
  falhou,
  recusa,
  desabilitado = false,
  agora,
  aoEscolher,
  aoTentarNovamente,
  rodape,
}: CartaoDocumentoProps) {
  const idBase = useId();
  const idTitulo = `${idBase}-titulo`;
  const entradaRef = useRef<HTMLInputElement>(null);
  // Hora de referência do "Enviado há X": fixada quando o cartão aparece (não muda a cada render).
  const [horaDaTela] = useState(() => new Date());

  // A prévia é um link temporário do navegador (createObjectURL), só para imagem escolhida. Criada num efeito
  // e revogada ao trocar o arquivo e ao sair da tela (com o StrictMode, o efeito roda duas vezes e a última
  // URL criada é a que fica no estado).
  const [previa, setPrevia] = useState<{ arquivo: File; url: string } | null>(null);
  useEffect(() => {
    if (arquivo === null || !ehImagemDocumento(arquivo.type)) return;
    const url = URL.createObjectURL(arquivo);
    // Sincroniza com um recurso externo (o link do navegador). Quando o arquivo muda, a prévia antiga
    // deixa de valer (ver `previaUrl`) e a URL antiga é revogada no cleanup.
    // oxlint-disable-next-line react/set-state-in-effect
    setPrevia({ arquivo, url });
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);
  const previaUrl = previa !== null && previa.arquivo === arquivo ? previa.url : null;

  const estado = estadoCartaoDocumento({
    selecionado: arquivo !== null,
    enviado: enviado !== null,
    enviando,
    falhou,
  });
  const selo = estado === 'vazio' ? null : SELOS[estado];
  const ocupado = enviando || desabilitado;

  // Nome e tamanho do que aparece na linha: o arquivo escolhido, ou o gravado no servidor.
  const nome = arquivo?.name ?? enviado?.nomeArquivo ?? '';
  const tamanho = arquivo?.size ?? enviado?.tamanhoBytes ?? null;
  const tipoConteudo = arquivo?.type ?? enviado?.tipoConteudo ?? '';
  const tempoEnvio =
    enviado !== null && arquivo === null ? formatarTempoDecorrido(enviado.dataEnvio, agora ?? horaDaTela) : null;

  function aoMudarEntrada(evento: ChangeEvent<HTMLInputElement>) {
    const escolhido = evento.target.files?.[0];
    // Zera o campo: escolher de novo o mesmo arquivo também dispara a mudança.
    evento.target.value = '';
    if (escolhido !== undefined) aoEscolher(escolhido);
  }

  function abrirSeletor() {
    entradaRef.current?.click();
  }

  return (
    <section aria-labelledby={idTitulo} data-estado={estado} className="flex min-w-0 flex-col gap-3">
      {recusa !== null && (
        <p role="alert" className="flex items-start gap-2 rounded-bloco bg-erro-fundo p-3 text-corpo-denso text-erro-texto">
          <Icone nome="error" tamanho={16} className="mt-0.5 shrink-0" />
          <span>{mensagemRecusaDocumento(recusa)}</span>
        </p>
      )}

      <ZonaEnvioArquivo situacao={ZONA_POR_ESTADO[estado]}>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 id={idTitulo} className="text-titulo-md font-semibold text-preto">
            {titulo}
          </h3>
          {estado === 'vazio' ? (
            <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_DOCUMENTO_VAZIO}</p>
          ) : (
            <p className="truncate text-corpo-denso font-semibold text-preto" title={nome}>
              {nome}
            </p>
          )}
          {estado !== 'vazio' && (
            <p className="text-corpo-denso text-texto-secundario">
              {[
                tamanho !== null ? formatarTamanhoArquivo(tamanho) : null,
                tempoEnvio !== null ? MENSAGEM_DOCUMENTO_ENVIADO_HA(tempoEnvio) : null,
              ]
                .filter((parte) => parte !== null)
                .join(', ')}
            </p>
          )}
          {(estado === 'vazio' || estado === 'erro') && (
            <p className="text-corpo-denso text-texto-secundario">{formatos}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {selo !== null && (
            <span className={`inline-flex items-center gap-1 rounded-pilula px-2.5 py-0.5 text-corpo-denso font-semibold ${selo.classes}`}>
              <Icone nome={selo.icone} tamanho={14} />
              {selo.texto}
            </span>
          )}
          {estado === 'vazio' && (
            <Botao
              variante="secundario"
              tamanho="medio"
              icone="folder_open"
              onClick={abrirSeletor}
              disabled={ocupado}
              className={CLASSE_BOTAO_CARTAO}
            >
              {MENSAGEM_DOCUMENTO_SELECIONAR}
            </Botao>
          )}
          {estado !== 'vazio' && !enviando && (
            <Botao
              variante="secundario"
              tamanho="medio"
              icone="sync"
              onClick={abrirSeletor}
              disabled={ocupado}
              className={CLASSE_BOTAO_CARTAO}
            >
              {MENSAGEM_DOCUMENTO_SUBSTITUIR}
            </Botao>
          )}
          {falhou && !enviando && (
            <Botao
              variante="primario"
              tamanho="medio"
              icone="refresh"
              onClick={aoTentarNovamente}
              disabled={desabilitado}
              className={CLASSE_BOTAO_CARTAO}
            >
              {MENSAGEM_DOCUMENTO_TENTAR_DE_NOVO}
            </Botao>
          )}
        </div>

        {estado !== 'vazio' && (
          <div className="flex w-full flex-col gap-3">
            <AreaPrevia previa={previaUrl} tipoConteudo={tipoConteudo} />
            {enviando && (
              <progress
                aria-label={MENSAGEM_DOCUMENTO_PROGRESSO}
                max={100}
                value={percentualProgresso(progresso)}
                className="h-2 w-full appearance-none overflow-hidden rounded-pilula bg-linha-cinza [&::-moz-progress-bar]:bg-preto [&::-webkit-progress-bar]:bg-linha-cinza [&::-webkit-progress-value]:bg-preto"
              />
            )}
            {falhou && !enviando && (
              <p className="flex items-start gap-2 text-corpo-denso text-erro-texto">
                <Icone nome="error" tamanho={16} className="mt-0.5 shrink-0" />
                <span>{MENSAGEM_DOCUMENTO_ERRO_ENVIO}</span>
              </p>
            )}
          </div>
        )}
      </ZonaEnvioArquivo>

      {rodape}

      <input
        ref={entradaRef}
        type="file"
        accept={ACCEPT_DOCUMENTO}
        tabIndex={-1}
        aria-label={`${MENSAGEM_DOCUMENTO_ESCOLHER_ARQUIVO}: ${titulo}`}
        className="sr-only"
        disabled={ocupado}
        onChange={aoMudarEntrada}
      />
    </section>
  );
}
