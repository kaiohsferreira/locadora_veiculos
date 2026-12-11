import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Icone } from './Icone';

/**
 * primario (preto, ação principal), secundario e contorno (contornados, mesmo visual), fantasma (só texto), perigo
 * (destrutivo, contornado em vermelho), sobrePretoContornado e sobrePretoCheio (para usar sobre fundo preto).
 */
export type VarianteBotao =
  | 'primario'
  | 'secundario'
  | 'contorno'
  | 'fantasma'
  | 'perigo'
  | 'sobrePretoContornado'
  | 'sobrePretoCheio';
/**
 * `garagem` (52 px, texto de 17 px): botão principal das telas de acesso sobre a garagem (protótipo `.bw`). Acrescentado
 * em 11/12/2026; os outros tamanhos seguem iguais.
 */
export type TamanhoBotao = 'pequeno' | 'medio' | 'grande' | 'garagem';

interface PropsVisuaisBotao {
  /**
   * primario (preto), secundario e contorno (contornados), fantasma, perigo (destrutivo), sobrePretoContornado e
   * sobrePretoCheio. Padrão: primario.
   */
  variante?: VarianteBotao;
  /**
   * Altura mínima (alvo de clique). Padrão: `grande` (48 px) na primario, do `.bp` do protótipo; `medio` (44 px) nas demais.
   * `pequeno` (40 px) só em linha de tabela.
   */
  tamanho?: TamanhoBotao;
  /** Ocupa toda a largura disponível. */
  larguraTotal?: boolean;
  /** Ícone Material Symbols à esquerda do texto. */
  icone?: string;
  /** Ícone Material Symbols à direita do texto. */
  iconeDireita?: string;
}

export interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement>, PropsVisuaisBotao {
  /** Mostra o indicador de carregamento e bloqueia novos cliques. */
  carregando?: boolean;
}

/** Link com a aparência do Botao: as mesmas variantes e tamanhos. */
export type BotaoLinkProps = LinkProps & PropsVisuaisBotao;

/**
 * Base de todos os botões do redesign: canto de 6 px, peso 600, transição que respeita movimento reduzido. O foco usa o
 * contorno global (3 px, acento), que vale também sobre preto (as variantes sobre preto trocam a cor do contorno).
 */
const CLASSES_BASE =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-controle font-semibold transition-colors motion-reduce:transition-none ' +
  'disabled:cursor-not-allowed';

/**
 * Visual de cada variante. Os botões contornados usam 1,5 px, como o protótipo (`.bs`, `.bx`). A principal, desabilitada,
 * usa as cores do `.bp[disabled]` do protótipo; as demais usam a opacidade de desabilitado (o protótipo não define outra).
 */
const CLASSES_VARIANTE: Readonly<Record<VarianteBotao, string>> = {
  primario:
    'bg-preto text-branco enabled:hover:bg-preto-superficie-alta disabled:border-desabilitado-fundo disabled:bg-desabilitado-fundo disabled:text-desabilitado-texto',
  secundario:
    'border-1.5 border-preto bg-branco text-preto enabled:hover:bg-preto enabled:hover:text-branco disabled:opacity-60',
  contorno:
    'border-1.5 border-preto bg-branco text-preto enabled:hover:bg-preto enabled:hover:text-branco disabled:opacity-60',
  fantasma: 'bg-transparent text-preto enabled:hover:bg-cinza-medio disabled:opacity-60',
  perigo:
    'border-1.5 border-erro bg-branco text-erro enabled:hover:bg-erro enabled:hover:text-branco disabled:opacity-60',
  sobrePretoContornado:
    'border-1.5 border-branco bg-transparent text-branco enabled:hover:bg-branco enabled:hover:text-preto focus-visible:outline-acento-foco-sobre-preto disabled:opacity-60',
  sobrePretoCheio:
    'bg-branco text-preto enabled:hover:bg-linha focus-visible:outline-acento-foco-sobre-preto disabled:opacity-60',
};

/** Links não têm estado "disabled": o hover é aplicado direto. */
const CLASSES_VARIANTE_LINK: Readonly<Record<VarianteBotao, string>> = {
  primario: 'bg-preto text-branco hover:bg-preto-superficie-alta',
  secundario: 'border-1.5 border-preto bg-branco text-preto hover:bg-preto hover:text-branco',
  contorno: 'border-1.5 border-preto bg-branco text-preto hover:bg-preto hover:text-branco',
  fantasma: 'bg-transparent text-preto hover:bg-cinza-medio',
  perigo: 'border-1.5 border-erro bg-branco text-erro hover:bg-erro hover:text-branco',
  sobrePretoContornado:
    'border-1.5 border-branco bg-transparent text-branco hover:bg-branco hover:text-preto focus-visible:outline-acento-foco-sobre-preto',
  sobrePretoCheio: 'bg-branco text-preto hover:bg-linha focus-visible:outline-acento-foco-sobre-preto',
};

/** Alturas mínimas (alvo de clique): pequeno = 40 px (só em linha de tabela); medio = 44 px; grande = 48 px. */
const CLASSES_TAMANHO: Readonly<Record<TamanhoBotao, string>> = {
  pequeno: 'min-h-10 px-3 text-corpo-denso',
  medio: 'min-h-11 px-4 text-apoio-leitura',
  grande: 'min-h-12 px-6 text-corpo',
  garagem: 'min-h-[52px] px-6 text-botao-garagem',
};

const TAMANHO_ICONE: Readonly<Record<TamanhoBotao, number>> = {
  pequeno: 16,
  medio: 18,
  grande: 20,
  garagem: 20,
};

/** Altura padrão: 48 px na principal (`.bp`), 44 px nas demais. */
function tamanhoPadrao(variante: VarianteBotao): TamanhoBotao {
  return variante === 'primario' ? 'grande' : 'medio';
}

/**
 * Botão de ação. Para que serve: disparar uma ação (salvar, confirmar, cancelar). Para navegação, use BotaoLink.
 * Classe do protótipo: `.bp` (principal, 48 px), `.bs` (secundario), `.bx` (perigo), `.ho` (sobrePretoContornado)
 * e o botão cheio sobre preto (sobrePretoCheio). Exemplo: `<Botao variante="primario" icone="save">Salvar</Botao>`.
 */
export const Botao = forwardRef<HTMLButtonElement, BotaoProps>(function Botao(
  {
    variante = 'primario',
    tamanho,
    larguraTotal = false,
    icone,
    iconeDireita,
    carregando = false,
    disabled,
    type = 'button',
    className = '',
    children,
    ...props
  },
  ref,
) {
  const tamanhoEfetivo = tamanho ?? tamanhoPadrao(variante);
  const classesEstilo = `${CLASSES_BASE} ${CLASSES_VARIANTE[variante]} ${CLASSES_TAMANHO[tamanhoEfetivo]}`;
  const tamanhoIcone = TAMANHO_ICONE[tamanhoEfetivo];

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      className={`${classesEstilo} ${larguraTotal ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {carregando ? (
        <span
          className="h-4 w-4 motion-safe:animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : (
        icone && <Icone nome={icone} tamanho={tamanhoIcone} />
      )}
      {children}
      {iconeDireita && !carregando && <Icone nome={iconeDireita} tamanho={tamanhoIcone} />}
    </button>
  );
});

/**
 * Link de navegação com a aparência do Botao. Para que serve: levar a outra rota com cara de botão.
 * Classe do protótipo: `.bp` / `.bs` em `<a>`. Exemplo: `<BotaoLink to="/reservas" variante="secundario">Ver reservas</BotaoLink>`.
 */
export const BotaoLink = forwardRef<HTMLAnchorElement, BotaoLinkProps>(function BotaoLink(
  {
    variante = 'primario',
    tamanho,
    larguraTotal = false,
    icone,
    iconeDireita,
    className = '',
    children,
    ...props
  },
  ref,
) {
  const tamanhoEfetivo = tamanho ?? tamanhoPadrao(variante);
  const classesEstilo = `${CLASSES_BASE} ${CLASSES_VARIANTE_LINK[variante]} ${CLASSES_TAMANHO[tamanhoEfetivo]}`;
  return (
    <Link
      ref={ref}
      className={`${classesEstilo} ${larguraTotal ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {icone && <Icone nome={icone} tamanho={TAMANHO_ICONE[tamanhoEfetivo]} />}
      {children}
      {iconeDireita && <Icone nome={iconeDireita} tamanho={TAMANHO_ICONE[tamanhoEfetivo]} />}
    </Link>
  );
});
