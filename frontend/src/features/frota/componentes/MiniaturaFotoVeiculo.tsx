import { useState } from 'react';
import { Botao, ImagemVeiculo, Icone } from '@/components/ui';
import { PERCENTUAL_MAXIMO } from '@/lib/fotosVeiculo';
import {
  MENSAGEM_FOTOS_AGUARDANDO,
  MENSAGEM_FOTOS_ERRO_ENVIO,
  MENSAGEM_FOTOS_PRINCIPAL,
  MENSAGEM_FOTOS_REMOVER_IMAGEM,
  MENSAGEM_FOTOS_TENTAR_DE_NOVO,
  mensagemFotoEnviando,
  mensagemFotoRemoverNumero,
} from '@/lib/mensagensFotosVeiculo';

/** Estado visual de uma miniatura: foto gravada, ou da fila (aguardando, enviando, com erro). */
export type EstadoMiniatura = 'gravada' | 'aguardando' | 'enviando' | 'erro';

export interface MiniaturaFotoVeiculoProps {
  /** Posição na lista, a partir de 1 (usada no nome acessível do botão de remover). */
  posicao: number;
  /**
   * Imagem a mostrar: URL da foto gravada ou prévia local da fila. Nula quando a foto gravada não tem arquivo: aparece
   * o ícone de carro no lugar da imagem.
   */
  url: string | null;
  /** Texto alternativo da foto. */
  alt: string;
  estado: EstadoMiniatura;
  /** Selo "Foto Principal": só na primeira foto gravada. */
  principal?: boolean;
  /** Progresso do envio, de 0 a 100 (só no estado "enviando"). */
  percentual?: number;
  /** Mensagem do erro de envio (só no estado "erro"). */
  mensagemErro?: string | null;
  /**
   * Prévia local da foto que acabou de ser enviada (só no estado "gravada"). Continua visível por cima da imagem do
   * servidor até ela carregar ou falhar; depois sai. A fila libera a prévia por conta própria.
   */
  previaAteCarregar?: string | null;
  /**
   * Só a foto gravada sem arquivo: o botão de remover fica sempre visível, sem depender do mouse (toque, foco ou hover).
   * Padrão falso: as demais miniaturas seguem com o botão escondido fora do hover.
   */
  removerSempreVisivel?: boolean;
  /** Remover a foto. Sem a função (modo leitura, lote 4), a miniatura não tem o botão de remover. */
  aoRemover?: () => void;
  aoTentarDeNovo?: () => void;
}

/**
 * Miniatura da lista de fotos, no tamanho do `.vth` do back office: caixa de 84 x 58 px, com a imagem, a faixa de erro e
 * a barra de envio. Ao lado da caixa ficam o selo "Foto Principal", o botão de remover, o estado (aguardando ou
 * progresso) e, no erro, a mensagem completa com "Tentar de novo" (com quebra de linha, sem cortar). O botão de remover
 * some enquanto a foto envia. A foto gravada sem arquivo usa o estado "erro", sem imagem (url nula), com o texto do
 * servidor e sem "Tentar de novo"; nela o botão de remover fica sempre visível (`removerSempreVisivel`).
 */
export function MiniaturaFotoVeiculo({
  posicao,
  url,
  alt,
  estado,
  principal = false,
  percentual = 0,
  mensagemErro = null,
  previaAteCarregar = null,
  removerSempreVisivel = false,
  aoRemover,
  aoTentarDeNovo,
}: MiniaturaFotoVeiculoProps) {
  const podeRemover = estado !== 'enviando' && aoRemover !== undefined;
  const comErro = estado === 'erro';
  // A prévia fica guardada aqui: a fila a libera depois do fim do lote, mas a miniatura só a deixa ao carregar a imagem do servidor.
  const [previaVisivel, setPreviaVisivel] = useState<string | null>(previaAteCarregar);
  const encerrarPrevia = () => setPreviaVisivel(null);

  return (
    <li className="group relative flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2">
      <div className="relative h-[58px] w-[84px] shrink-0 overflow-hidden rounded-controle bg-linha-clara">
        <ImagemVeiculo
          url={url}
          alt={alt}
          aoCarregar={encerrarPrevia}
          aoFalhar={encerrarPrevia}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        {previaVisivel !== null && (
          <img src={previaVisivel} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
        )}

        {estado === 'enviando' && (
          <div className="absolute inset-x-0 bottom-0 bg-preto/80 px-1 pb-1 pt-0.5">
            <progress
              value={percentual}
              max={PERCENTUAL_MAXIMO}
              aria-label={mensagemFotoEnviando(percentual)}
              className="block h-1 w-full appearance-none overflow-hidden rounded-full border-0 bg-branco/30 [&::-moz-progress-bar]:bg-acento [&::-webkit-progress-bar]:bg-branco/30 [&::-webkit-progress-value]:bg-acento"
            />
          </div>
        )}

        {comErro && (
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-erro py-0.5 text-branco">
            <Icone nome="error" tamanho={14} />
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <div className="flex w-full items-center gap-2">
          {principal && (
            <span className="flex items-center gap-0.5 rounded-pilula bg-preto px-2 py-0.5 text-corpo-denso font-bold text-branco">
              <Icone nome="star" tamanho={12} />
              {MENSAGEM_FOTOS_PRINCIPAL}
            </span>
          )}

          {podeRemover && (
            <button
              type="button"
              onClick={aoRemover}
              title={MENSAGEM_FOTOS_REMOVER_IMAGEM}
              aria-label={mensagemFotoRemoverNumero(posicao)}
              className={`ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-miudo border-1.5 border-preto bg-branco text-preto transition-opacity hover:bg-preto hover:text-branco focus-visible:opacity-100 focus-visible:outline-acento${
                removerSempreVisivel ? '' : ' [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100'
              }`}
            >
              <Icone nome="close" tamanho={14} />
            </button>
          )}
        </div>

        {estado === 'aguardando' && <p className="text-corpo-denso text-texto-secundario">{MENSAGEM_FOTOS_AGUARDANDO}</p>}

        {estado === 'enviando' && <p className="text-corpo-denso text-texto-secundario">{mensagemFotoEnviando(percentual)}</p>}

        {comErro && (
          <div className="flex w-full flex-col items-start gap-2">
            <p role="alert" className="break-words text-corpo-denso font-medium text-erro-texto">
              {mensagemErro ?? MENSAGEM_FOTOS_ERRO_ENVIO}
            </p>
            {aoTentarDeNovo && (
              <Botao
                variante="contorno"
                tamanho="pequeno"
                icone="refresh"
                onClick={aoTentarDeNovo}
                className="w-full !h-auto py-1.5 !whitespace-normal"
              >
                {MENSAGEM_FOTOS_TENTAR_DE_NOVO}
              </Botao>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
