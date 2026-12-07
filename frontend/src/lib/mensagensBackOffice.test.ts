import { describe, expect, it } from 'vitest';
import { MENSAGEM_ABRIR_MENU, MENSAGEM_FECHAR_MENU, MENSAGEM_MENU_BACKOFFICE } from '@/lib/mensagensBackOffice';
import * as mensagens from '@/lib/mensagens';

describe('textos do menu do back office (telas abaixo de 1024 px)', () => {
  it('botão de abrir, nome da gaveta e botão de fechar com o texto exato', () => {
    expect([MENSAGEM_ABRIR_MENU, MENSAGEM_MENU_BACKOFFICE, MENSAGEM_FECHAR_MENU]).toEqual([
      'Abrir menu',
      'Menu do back office',
      'Fechar menu',
    ]);
  });

  it('os textos chegam por mensagens.ts', () => {
    expect(mensagens.MENSAGEM_ABRIR_MENU).toBe('Abrir menu');
    expect(mensagens.MENSAGEM_MENU_BACKOFFICE).toBe('Menu do back office');
    expect(mensagens.MENSAGEM_FECHAR_MENU).toBe('Fechar menu');
  });
});
