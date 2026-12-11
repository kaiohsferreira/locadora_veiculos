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
 * Variantes do back office do cadastro de veículo (tela 05). Têm altura, espaçamento e cantos próprios do desenho, então
 * ignoram `tamanho`. Só existem para essa tela: as variantes de `VarianteBotao` seguem iguais.
 */
export type VarianteBotaoDesenho = 'cinzaAzulado' | 'azulMarinho' | 'laranjaAcao' | 'azulProfundo';
/**
 * `garagem` (52 px, texto de 17 px): botão principal das telas de acesso sobre a garagem (protótipo `.bw`). Acrescentado
 * em 11/12/2026; os outros tamanhos seguem iguais.
 */
export type TamanhoBotao = 'pequeno' | 'medio' | 'grande' | 'garagem';

interface PropsVisuaisBotao {
  /**
   * primario (preto), secundario e contorno (contornados), fantasma, perigo (destrutivo), sobrePretoContornado e
   * sobrePretoCheio. Variantes da tela 05 (`cinzaAzulado`, `azulMarinho`, `laranjaAcao`, `azulProfundo`) são do desenho
   * antigo. Padrão: primario.
   */
  variante?: VarianteBotao | VarianteBotaoDesenho;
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

/**
 * Variante do link da tela 11 (Gestão de Frota): o botão laranja "Cadastrar Novo Veículo" do desenho, com 40px, canto de
 * 2px e hover em vermelho-ferrugem. As demais variantes de link seguem iguais.
 */
export type VarianteBotaoLinkDesenho = 'frota';

/** Link com a aparência do Botao: as variantes gerais e a da tela 11 (as da tela 05 são de botão, não de link). */
export interface BotaoLinkProps extends LinkProps, Omit<PropsVisuaisBotao, 'variante'> {
  variante?: VarianteBotao | VarianteBotaoLinkDesenho;
}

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
    'border-[1.5px] border-preto bg-branco text-preto enabled:hover:bg-preto enabled:hover:text-branco disabled:opacity-60',
  contorno:
    'border-[1.5px] border-preto bg-branco text-preto enabled:hover:bg-preto enabled:hover:text-branco disabled:opacity-60',
  fantasma: 'bg-transparent text-preto enabled:hover:bg-cinza-medio disabled:opacity-60',
  perigo:
    'border-[1.5px] border-erro bg-branco text-erro enabled:hover:bg-erro enabled:hover:text-branco disabled:opacity-60',
  sobrePretoContornado:
    'border-[1.5px] border-branco bg-transparent text-branco enabled:hover:bg-branco enabled:hover:text-preto focus-visible:outline-acento-foco-sobre-preto disabled:opacity-60',
  sobrePretoCheio:
    'bg-branco text-preto enabled:hover:bg-linha focus-visible:outline-acento-foco-sobre-preto disabled:opacity-60',
};

/** Links não têm estado "disabled": o hover é aplicado direto. */
const CLASSES_VARIANTE_LINK: Readonly<Record<VarianteBotao, string>> = {
  primario: 'bg-preto text-branco hover:bg-preto-superficie-alta',
  secundario: 'border-[1.5px] border-preto bg-branco text-preto hover:bg-preto hover:text-branco',
  contorno: 'border-[1.5px] border-preto bg-branco text-preto hover:bg-preto hover:text-branco',
  fantasma: 'bg-transparent text-preto hover:bg-cinza-medio',
  perigo: 'border-[1.5px] border-erro bg-branco text-erro hover:bg-erro hover:text-branco',
  sobrePretoContornado:
    'border-[1.5px] border-branco bg-transparent text-branco hover:bg-branco hover:text-preto focus-visible:outline-acento-foco-sobre-preto',
  sobrePretoCheio: 'bg-branco text-preto hover:bg-linha focus-visible:outline-acento-foco-sobre-preto',
};

/** Alturas mínimas (alvo de clique): pequeno = 40 px (só em linha de tabela); medio = 44 px; grande = 48 px. */
const CLASSES_TAMANHO: Readonly<Record<TamanhoBotao, string>> = {
  pequeno: 'min-h-10 px-3 text-corpo-denso',
  medio: 'min-h-11 px-4 text-apoio-leitura',
  grande: 'min-h-12 px-6 text-corpo',
  garagem: 'min-h-[52px] px-6 text-botao-garagem',
};

/** Base das variantes do desenho: 40px, canto de 2px, texto semibold e anel de foco do próprio botão. */
const CLASSES_BASE_DESENHO =
  'inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-sm text-corpo-denso font-semibold transition-colors ' +
  'disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-acao';

/** Link da tela 11: 40px, canto de 2px, ícone e texto com 4px entre eles, sombra leve e hover em `frota-oficina`. */
const CLASSES_LINK_FROTA =
  'inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-sm bg-orange-acao px-4 text-corpo-denso font-semibold text-branco shadow-sm transition-all ' +
  'hover:bg-frota-oficina focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-acao active:scale-95';

/** Estilo completo de cada variante do desenho (tela 05). Hover só com o botão habilitado, como nas demais variantes. */
const CLASSES_DESENHO: Readonly<Record<VarianteBotaoDesenho, string>> = {
  cinzaAzulado: `${CLASSES_BASE_DESENHO} bg-steel-suave px-4 text-texto-desenho enabled:hover:bg-steel-alto`,
  azulMarinho: `${CLASSES_BASE_DESENHO} bg-navy px-4 text-branco enabled:hover:bg-navy-marinho`,
  laranjaAcao: `${CLASSES_BASE_DESENHO} gap-1.5 bg-orange-acao px-6 font-bold text-branco shadow-acao-laranja enabled:hover:bg-status-pendente`,
  azulProfundo: `${CLASSES_BASE_DESENHO} gap-1.5 bg-navy-profundo px-6 font-bold text-branco shadow-acao-laranja`,
};

function ehVarianteDesenho(variante: VarianteBotao | VarianteBotaoDesenho): variante is VarianteBotaoDesenho {
  return variante in CLASSES_DESENHO;
}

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
  const desenho = ehVarianteDesenho(variante);
  const tamanhoEfetivo = desenho ? 'medio' : (tamanho ?? tamanhoPadrao(variante));
  const classesEstilo = desenho
    ? CLASSES_DESENHO[variante]
    : `${CLASSES_BASE} ${CLASSES_VARIANTE[variante]} ${CLASSES_TAMANHO[tamanhoEfetivo]}`;
  const tamanhoIcone = desenho ? TAMANHO_ICONE.medio : TAMANHO_ICONE[tamanhoEfetivo];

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
  const tamanhoEfetivo = tamanho ?? (variante === 'frota' ? 'medio' : tamanhoPadrao(variante));
  const classesEstilo =
    variante === 'frota'
      ? CLASSES_LINK_FROTA
      : `${CLASSES_BASE} ${CLASSES_VARIANTE_LINK[variante]} ${CLASSES_TAMANHO[tamanhoEfetivo]}`;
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
