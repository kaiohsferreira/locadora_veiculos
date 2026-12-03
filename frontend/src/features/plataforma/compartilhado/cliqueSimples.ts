/** Campos do evento de mouse que dizem se o clique pede outra coisa que a navegação comum. */
export interface EventoCliqueLink {
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/**
 * Clique simples: botão principal, sem Ctrl, Cmd, Shift nem Alt. Só ele é tratado pela tela; os outros (nova aba, nova
 * janela, botão do meio) ficam com o navegador, que segue o endereço do link.
 */
export function ehCliqueSimples(evento: EventoCliqueLink): boolean {
  return evento.button === 0 && !evento.ctrlKey && !evento.metaKey && !evento.shiftKey && !evento.altKey;
}
