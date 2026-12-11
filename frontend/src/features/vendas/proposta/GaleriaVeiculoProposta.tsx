import { useState, type ReactNode } from 'react';
import { Icone, ImagemVeiculo } from '@/components/ui';
import {
  PROPOSTA_GALERIA_ANTERIOR,
  PROPOSTA_GALERIA_FALHA,
  PROPOSTA_GALERIA_PROXIMA,
  PROPOSTA_GALERIA_ROTULO,
  propostaGaleriaContador,
  propostaGaleriaFoto,
  propostaGaleriaSelecionar,
} from '@/lib/mensagensProposta';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';

/** Tamanho do ícone de carro na foto grande quando não há foto: o mesmo da capa do cartão. */
const TAMANHO_ICONE_FOTO_GRANDE = 72;

/** Palco: fundo preto, proporção 16:10, borda `preto-superficie-alta` e cantos do token `palco` (14 px). */
const CLASSE_PALCO =
  'relative aspect-[16/10] w-full overflow-hidden rounded-palco border border-preto-superficie-alta bg-preto';

/** Troca por esmaecimento (DESIGN.md, carrossel da proposta). Com prefers-reduced-motion, a troca é instantânea. */
const CLASSE_SLIDE =
  'absolute inset-0 transition-opacity duration-carrossel ease-carrossel motion-reduce:transition-none';

/** Foco dos controles sobre preto (protótipo: `.dk :focus-visible`, #FF7A4D). */
const CLASSE_FOCO =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento-foco-sobre-preto';

/** Seta do protótipo (`.ar`): 44 px, borda 1 px `preto-borda`, raio 8 px, fundo `preto-superficie`, ícone branco. */
const CLASSE_SETA = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-bloco border border-preto-borda bg-preto-superficie text-branco transition-colors hover:border-preto-campo-borda hover:bg-preto-superficie-alta motion-reduce:transition-none ${CLASSE_FOCO}`;

/** Mensagens da galeria sobre o palco preto: texto claro (`erro-fundo`), nunca vermelho escuro sobre preto. */
const CLASSE_MENSAGEM_SOBRE_PRETO =
  'flex items-center gap-2 rounded-bloco border border-preto-borda bg-preto-superficie px-4 py-2 text-corpo-denso text-erro-fundo';

export interface GaleriaVeiculoPropostaProps {
  /** Fotos na ordem de exibição (a primeira é a capa), até 15. Lista vazia mostra o ícone de carro. */
  fotos: FotoCapaVeiculo[];
  /** Marca e modelo: texto alternativo das fotos. */
  titulo: string;
  /** Aviso do servidor sobre as fotos, mostrado numa faixa abaixo da galeria. Nulo quando não há erro. */
  erro: string | null;
  /** Chamado quando uma foto do carrossel falha ao carregar (a tela decide se refaz a consulta). */
  aoFalharFoto: () => void;
  /** Conteúdo por cima do palco, no canto inferior esquerdo (a quilometragem, no cartão). */
  sobreFoto?: ReactNode;
}

/**
 * Carrossel de fotos do cartão do carro na proposta (protótipo `telas/Proposta.html` e DESIGN.md).
 *
 * - Palco preto com as fotos empilhadas; a troca é por esmaecimento de 0,55 s, sem deslizar. Sem transição com
 *   prefers-reduced-motion.
 * - Com 2 ou mais fotos, a linha abaixo do palco tem os indicadores à esquerda (o ativo é mais largo) e, à direita, o
 *   contador "1 / 3" (aria-live="polite"), a seta anterior e a próxima. As setas dão a volta.
 * - Com 1 foto ou nenhuma, não há setas, indicadores nem contador.
 * - As fotos inativas ficam com aria-hidden. A URL que falha mostra a mensagem da galeria e chama `aoFalharFoto`.
 * - A galeria fica numa faixa preta: todos os textos e controles usam tons claros sobre preto.
 */
export function GaleriaVeiculoProposta({ fotos, titulo, erro, aoFalharFoto, sobreFoto }: GaleriaVeiculoPropostaProps) {
  const [indice, definirIndice] = useState(0);
  const [urlsComFalha, marcarFalha] = useState<ReadonlySet<string>>(() => new Set());
  // Se a lista encolheu e o índice ficou fora dela, volta para a primeira foto (ajuste durante a renderização).
  if (indice > 0 && indice >= fotos.length) definirIndice(0);

  // Sem foto: um único slide sem URL (o ícone de carro). Assim o palco aparece igual nos dois casos.
  const slides: ReadonlyArray<string | null> = fotos.length > 0 ? fotos.map((foto) => foto.url) : [null];
  const total = slides.length;
  const atual = indice < total ? indice : 0;
  const varias = fotos.length > 1;
  const urlAtual = slides[atual];
  const falhouAtual = urlAtual !== null && urlsComFalha.has(urlAtual);

  function irPara(proximo: number) {
    definirIndice(((proximo % total) + total) % total);
  }

  return (
    <section aria-roledescription="carrossel" aria-label={PROPOSTA_GALERIA_ROTULO}>
      <div className={CLASSE_PALCO}>
        {slides.map((url, posicao) => {
          const ativo = posicao === atual;
          return (
            <section
              key={posicao}
              aria-roledescription="slide"
              aria-label={propostaGaleriaFoto(posicao + 1, titulo)}
              aria-hidden={!ativo}
              className={`${CLASSE_SLIDE} ${ativo ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
            >
              <ImagemVeiculo
                url={url}
                alt=""
                ajuste="cover"
                className="h-full w-full"
                classeFundo="bg-preto"
                tamanhoIcone={TAMANHO_ICONE_FOTO_GRANDE}
                aoFalhar={() => {
                  if (url !== null) marcarFalha((anteriores) => new Set(anteriores).add(url));
                  aoFalharFoto();
                }}
              />
            </section>
          );
        })}

        {sobreFoto}
      </div>

      {varias && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <div className="flex items-center gap-0.5">
            {slides.map((_, posicao) => {
              const ativo = posicao === atual;
              return (
                <button
                  key={posicao}
                  type="button"
                  aria-label={propostaGaleriaSelecionar(posicao + 1)}
                  aria-current={ativo ? 'true' : undefined}
                  onClick={() => irPara(posicao)}
                  className={`group flex h-11 items-center justify-center rounded-indicador ${ativo ? 'w-11' : 'w-[22px]'} ${CLASSE_FOCO}`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 rounded-indicador transition-all duration-carrossel ease-carrossel motion-reduce:transition-none ${
                      ativo ? 'w-9 bg-branco' : 'w-2.5 bg-texto-secundario group-hover:bg-sobre-preto-apagado'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <p aria-live="polite" className="min-w-11 text-right text-apoio-leitura tabular-nums text-sobre-preto-secundario">
              {propostaGaleriaContador(atual + 1, total)}
            </p>
            <button type="button" aria-label={PROPOSTA_GALERIA_ANTERIOR} onClick={() => irPara(atual - 1)} className={CLASSE_SETA}>
              <Icone nome="chevron_left" tamanho={20} />
            </button>
            <button type="button" aria-label={PROPOSTA_GALERIA_PROXIMA} onClick={() => irPara(atual + 1)} className={CLASSE_SETA}>
              <Icone nome="chevron_right" tamanho={20} />
            </button>
          </div>
        </div>
      )}

      {falhouAtual && <output className={`mt-3 block ${CLASSE_MENSAGEM_SOBRE_PRETO}`}>{PROPOSTA_GALERIA_FALHA}</output>}

      {erro && (
        <output className={`mt-3 ${CLASSE_MENSAGEM_SOBRE_PRETO}`}>
          <Icone nome="image_not_supported" tamanho={18} />
          <span>{erro}</span>
        </output>
      )}
    </section>
  );
}
