/**
 * Painel lateral que acabou de abrir (categorias e locadoras da plataforma, acrescentado em 11/12/2026). O foco vai ao título
 * do painel, sem a rolagem automática do navegador, e o painel é levado para a vista com `block: 'nearest'`: em tela estreita
 * ele fica abaixo da tabela, e esta rolagem é o que o traz para a vista. Com "reduzir movimento" no sistema, a rolagem é
 * imediata (sem animação).
 */
export function focarPainelLateral(titulo: HTMLElement | null, painel: HTMLElement | null): void {
  if (titulo === null) return;
  titulo.focus({ preventScroll: true });
  painel?.scrollIntoView?.({ block: 'nearest', behavior: reduzirMovimento() ? 'auto' : 'smooth' });
}

/**
 * Esc fecha o painel lateral? Só com o foco dentro do painel, e nunca quando o alvo está num `dialog` (a confirmação de
 * remover foto ou de desativar, que ficam dentro ou por cima do painel) ou quando algum `dialog` está aberto na página.
 * Assim o Esc que fecha uma confirmação não fecha o painel junto, e o que foi digitado no painel continua.
 */
export function escFechaPainelLateral(evento: KeyboardEvent, painel: HTMLElement | null): boolean {
  if (evento.key !== 'Escape' || painel === null) return false;
  const alvo = evento.target;
  if (!(alvo instanceof Element) || !painel.contains(alvo)) return false;
  if (alvo.closest('dialog') !== null) return false;
  return document.querySelector('dialog[open]') === null;
}

/** Lê a preferência de movimento reduzido do sistema (sem `matchMedia`, como no jsdom, vale o movimento normal). */
export function reduzirMovimento(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
