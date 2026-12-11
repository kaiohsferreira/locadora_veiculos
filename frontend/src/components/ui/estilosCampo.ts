/** Classes compartilhadas pelos controles de formulário (Campo, CampoSenha e Select). */

/** Rótulo do campo padrão: visível sempre, acima do controle (DESIGN.md: 14 px, peso 600). */
export const CLASSES_ROTULO = 'text-corpo-denso font-semibold text-preto';

/** Texto de ajuda do campo padrão (14 px: texto de leitura nunca abaixo disso). */
export const CLASSES_DICA = 'text-corpo-denso text-texto-secundario';

/** Mensagem de erro: texto com ícone, nunca só a cor da borda. */
export const CLASSES_ERRO = 'flex items-center gap-1 text-corpo-denso font-semibold text-erro-texto';

/**
 * Alinha o botão ao lado de um campo com rótulo visível, só a partir de `sm` (abaixo dele o campo e o botão empilham):
 * 24px = linha do rótulo (`text-corpo-denso`, 20px) + `gap-1` do envoltório do campo (4px): o topo do botão cai na linha do
 * controle. Com o campo de filtro (`altura="filtro"`, 44 px), o botão médio (44 px) fica do mesmo tamanho. Se o rótulo ou o
 * `gap` mudarem neste arquivo, esta constante muda junto.
 */
export const CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM = 'sm:mt-6';

/**
 * Controle padrão (redesign): 48 px, canto de 6 px, borda de 1,5 px `borda-campo` que vira preta ao passar o mouse.
 * Sem `outline-none`: o foco visível é o contorno global laranja (3 px), que vale para teclado.
 */
const CLASSES_CONTROLE_BASE =
  'w-full rounded-controle border-1.5 bg-branco px-3 text-corpo text-preto transition-colors motion-reduce:transition-none ' +
  'placeholder:text-texto-secundario ' +
  'disabled:cursor-not-allowed disabled:bg-cinza-claro disabled:text-texto-secundario';

/**
 * Altura do controle padrão: 48 px. `filtro` = 44 px, a altura dos filtros do protótipo (`.flt .f`) e do botão médio.
 */
export type AlturaCampo = 'padrao' | 'filtro';

/** Classes do input/select conforme o estado de erro (a borda fica vermelha e a mensagem aparece junto, em texto). */
export function classesControle(temErro: boolean, altura: AlturaCampo = 'padrao'): string {
  const base = `${CLASSES_CONTROLE_BASE} ${altura === 'filtro' ? 'h-11' : 'h-12'}`;
  return temErro ? `${base} border-erro` : `${base} border-borda-campo hover:border-preto focus:border-preto`;
}

/**
 * Variante visual do campo. `padrao` é o visual de sempre; `sobrePreto` é o campo sobre fundo preto (tela de acesso e de
 * recuperação sobre a garagem).
 */
export type VarianteCampo = 'padrao' | 'sobrePreto';

/** Rótulo da variante sobrePreto: claro, peso 600, 16 px. Acrescentado em 11/12/2026. */
export const CLASSES_ROTULO_SOBRE_PRETO = 'text-corpo-denso font-semibold text-sobre-preto-rotulo';

/** Mensagem de erro sobre preto: tom claro (`erro-fundo`), para o contraste passar AA no fundo escuro. */
export const CLASSES_ERRO_SOBRE_PRETO = 'flex items-center gap-1 text-corpo-denso font-semibold text-erro-fundo';

/**
 * Campo sobre fundo preto (tela de acesso e de recuperação sobre a garagem, protótipo `.fd`). Fundo
 * `preto-campo-fundo`, borda de 1,5 px, 52 px de altura e canto de 8 px. `recuoDireito` reserva espaço para o botão de
 * mostrar a senha (só o CampoSenha usa). Com erro, a borda vira `erro-fundo` (claro sobre o fundo escuro).
 * Acrescentado em 11/12/2026: as outras variantes seguem iguais.
 */
export function classesControleSobrePreto(temErro: boolean, recuoDireito: boolean): string {
  const base =
    'h-[52px] w-full rounded-bloco border-1.5 bg-preto-campo-fundo px-3.5 text-corpo text-branco transition-colors ' +
    'motion-reduce:transition-none placeholder:text-preto-campo-placeholder focus-visible:outline-acento-foco-sobre-preto ' +
    'disabled:cursor-not-allowed disabled:opacity-60 ' +
    (recuoDireito ? 'pr-12' : '');
  return temErro ? `${base} border-erro-fundo` : `${base} border-preto-campo-borda hover:border-branco`;
}

/** Texto de apoio à direita do rótulo: mesma linha, alinhado ao fim. */
export const CLASSES_APOIO_ROTULO = 'text-corpo text-texto-secundario';

/** Espaço entre rótulo, controle e mensagens, por variante. */
export function classesEnvoltorioCampo(variante: VarianteCampo): string {
  return variante === 'sobrePreto' ? 'flex flex-col gap-1.5' : 'flex flex-col gap-1';
}

/** Rótulo conforme a variante. */
export function classesRotulo(variante: VarianteCampo): string {
  return variante === 'sobrePreto' ? CLASSES_ROTULO_SOBRE_PRETO : CLASSES_ROTULO;
}

/** Texto de ajuda conforme a variante (padrão: legenda pequena). */
export function classesDica(variante: VarianteCampo): string {
  return variante === 'sobrePreto' ? 'text-corpo-denso text-sobre-preto-secundario' : CLASSES_DICA;
}

/** Monta o aria-describedby a partir dos ids de dica e erro presentes. */
export function idsDescricao(...ids: (string | false | undefined)[]): string | undefined {
  const presentes = ids.filter((id): id is string => typeof id === 'string' && id.length > 0);
  return presentes.length > 0 ? presentes.join(' ') : undefined;
}
