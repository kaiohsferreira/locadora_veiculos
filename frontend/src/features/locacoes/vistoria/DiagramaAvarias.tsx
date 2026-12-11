import type { MouseEvent } from 'react';
import type { AnguloAvaria } from '@/types/avarias';
import { Botao } from '@/components/ui';
import { MENSAGENS_DEVOLUCAO } from '@/lib/mensagensDevolucao';
import {
  MENSAGEM_DIAGRAMA_DICA,
  MENSAGEM_DIAGRAMA_LEGENDA_ATIVO,
  MENSAGEM_DIAGRAMA_LEGENDA_CONFORME,
  MENSAGEM_DIAGRAMA_LEITURA,
  MENSAGEM_DIAGRAMA_REDEFINIR,
  MENSAGEM_DIAGRAMA_TITULO,
  mensagemBalaoAvariaDetalhe,
  mensagemBalaoAvariaTitulo,
  mensagemContagemQuadrante,
  mensagemMarcarNoAngulo,
  mensagemNomeAcessivelAvaria,
} from '@/lib/mensagensVistoriaAvarias';
import type { GravidadeAvaria } from '@/types/enums';
import { posicaoNoQuadrante } from './validacaoAvaria';
import { DesenhoAngulo } from './desenhoCarro';
import { NOME_QUADRANTE, ORDEM_ANGULOS, ROTULO_ANGULO, contarPorAngulo } from './avariasVistoria';

/** Avaria como o diagrama precisa dela: número na lista, ângulo e posição (quando existem). */
export interface MarcadorDiagrama {
  numero: number;
  angulo: AnguloAvaria | null;
  posX: number | null;
  posY: number | null;
  descricao: string;
  gravidade: GravidadeAvaria;
}

/** Marcação feita no diagrama. Pelo teclado a posição não existe: a pessoa digita X e Y no formulário. */
export interface MarcacaoDiagrama {
  angulo: AnguloAvaria;
  posX: number | null;
  posY: number | null;
}

export interface DiagramaAvariasProps {
  avarias: readonly MarcadorDiagrama[];
  /** Vistoria registrada: o mapa só mostra, sem marcar nem redefinir. */
  somenteLeitura?: boolean;
  aoMarcar?: (marcacao: MarcacaoDiagrama) => void;
  aoRedefinir?: () => void;
  /** Na edição o botão Redefinir marcadores fica visível; sem marcador para tirar, fica desabilitado (como no protótipo). */
  podeRedefinir?: boolean;
}

/** Marcador com ângulo e posição: só assim ele aparece no mapa (avaria sem posição fica só na lista). */
type MarcadorPosicionado = MarcadorDiagrama & { angulo: AnguloAvaria; posX: number; posY: number };

/** Ponto do marcador como percentual do quadrante. Sem posição, o marcador não aparece no mapa (só na lista). */
function marcadorVisivel(marcador: MarcadorDiagrama): marcador is MarcadorPosicionado {
  return marcador.angulo !== null && marcador.posX !== null && marcador.posY !== null;
}

interface QuadranteProps {
  angulo: AnguloAvaria;
  quantidade: number;
  marcadores: readonly MarcadorPosicionado[];
  somenteLeitura: boolean;
  aoMarcar?: (marcacao: MarcacaoDiagrama) => void;
}

/**
 * Cartão de um lado do veículo (protótipo `.dg`): nome e contagem em cima, desenho embaixo. O clique no desenho marca a
 * avaria no ponto clicado; a área é um botão para o teclado (ângulo, sem ponto).
 */
function Quadrante({ angulo, quantidade, marcadores, somenteLeitura, aoMarcar }: QuadranteProps) {
  const rotulo = ROTULO_ANGULO[angulo];

  function marcarComClique(evento: MouseEvent<HTMLButtonElement>): void {
    const retangulo = evento.currentTarget.getBoundingClientRect();
    // Clique do teclado (detail 0) não tem ponto: a posição fica para o formulário.
    if (evento.detail === 0) {
      aoMarcar?.({ angulo, posX: null, posY: null });
      return;
    }
    const ponto = posicaoNoQuadrante(retangulo.width, retangulo.height, evento.clientX - retangulo.left, evento.clientY - retangulo.top);
    aoMarcar?.({ angulo, posX: ponto.posX, posY: ponto.posY });
  }

  return (
    <div className="flex flex-col gap-2 rounded-zona border border-linha bg-cinza-claro p-3">
      <p className="flex items-center justify-between gap-2 text-corpo-denso font-semibold text-preto">
        <span>{NOME_QUADRANTE[angulo]}</span>
        <span className="font-normal text-texto-secundario">{mensagemContagemQuadrante(quantidade)}</span>
      </p>
      <div className="relative">
        <DesenhoAngulo angulo={angulo} />
        {!somenteLeitura && (
          <button
            type="button"
            aria-label={mensagemMarcarNoAngulo(rotulo)}
            onClick={marcarComClique}
            className="absolute inset-0 cursor-crosshair rounded-zona"
          />
        )}
        {marcadores.map((marcador) => (
          <span
            key={marcador.numero}
            style={{ left: `${marcador.posX}%`, top: `${marcador.posY}%` }}
            className="group/pin absolute z-10 flex h-marcador-avaria w-marcador-avaria -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-situacao-pendente-bolinha text-corpo-denso font-bold text-branco ring-[3px] ring-branco"
          >
            <span aria-hidden="true">{marcador.numero}</span>
            {/* Nome acessível do marcador: lido pelo leitor de tela, sem role forçado. */}
            <span className="sr-only">{mensagemNomeAcessivelAvaria(marcador.numero, marcador.descricao, MENSAGENS_DEVOLUCAO.gravidades[marcador.gravidade])}</span>
            {/* Balão do marcador: aparece com o ponteiro sobre ele. Não recebe clique. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 flex-col whitespace-nowrap rounded bg-preto px-2 py-1 text-left font-normal group-hover/pin:flex"
            >
              <span className="text-corpo-denso font-bold text-branco">{mensagemBalaoAvariaTitulo(marcador.numero, ROTULO_ANGULO[marcador.angulo])}</span>
              <span className="text-corpo-denso text-sobre-preto-secundario">
                {mensagemBalaoAvariaDetalhe(marcador.descricao, MENSAGENS_DEVOLUCAO.gravidades[marcador.gravidade])}
              </span>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Mapa de avarias (protótipo BoVistoria.html): quatro cartões (frente, traseira e laterais) com um marcador por avaria
 * posicionada. O clique no desenho marca a avaria no ponto clicado; o teclado marca o ângulo, e o X e o Y se digitam no
 * formulário. A legenda é texto, nunca só cor.
 */
export function DiagramaAvarias({ avarias, somenteLeitura = false, aoMarcar, aoRedefinir, podeRedefinir = false }: DiagramaAvariasProps) {
  const contagem = contarPorAngulo(avarias);
  const visiveis = avarias.filter(marcadorVisivel);

  return (
    <section aria-labelledby="titulo-mapa-avarias" className="flex flex-col gap-4">
      <div>
        <h2 id="titulo-mapa-avarias" className="text-titulo-secao text-preto">{MENSAGEM_DIAGRAMA_TITULO}</h2>
        <p className="text-corpo text-texto-secundario">{somenteLeitura ? MENSAGEM_DIAGRAMA_LEITURA : MENSAGEM_DIAGRAMA_DICA}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {ORDEM_ANGULOS.map((angulo) => (
          <Quadrante
            key={angulo}
            angulo={angulo}
            quantidade={contagem[angulo]}
            marcadores={visiveis.filter((marcador) => marcador.angulo === angulo)}
            somenteLeitura={somenteLeitura}
            aoMarcar={aoMarcar}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-6 text-corpo-denso text-texto-secundario">
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-3 rounded-full bg-situacao-pendente-bolinha" />
            {MENSAGEM_DIAGRAMA_LEGENDA_ATIVO}
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-texto-secundario" />
            {MENSAGEM_DIAGRAMA_LEGENDA_CONFORME}
          </span>
        </div>
        {!somenteLeitura && (
          <Botao type="button" variante="secundario" tamanho="pequeno" onClick={aoRedefinir} disabled={!podeRedefinir}>
            {MENSAGEM_DIAGRAMA_REDEFINIR}
          </Botao>
        )}
      </div>
    </section>
  );
}
