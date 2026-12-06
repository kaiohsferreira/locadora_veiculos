import { describe, expect, it } from 'vitest';
import * as mensagens from '@/lib/mensagens';

describe('textos da consulta da equipe da plataforma (aprovados pelo Kaio em 05/12/2026)', () => {
  it('são exatamente os quatro aprovados, e estão reexportados por mensagens.ts', () => {
    expect(mensagens.MENSAGEM_CONSULTA_ROTULO_LOCADORA).toBe('Locadora');
    expect(mensagens.MENSAGEM_CONSULTA_TODAS_LOCADORAS).toBe('Todas as locadoras');
    expect(mensagens.MENSAGEM_CONSULTA_LOCADORA_DESATIVADA).toBe('(desativada)');
    expect(mensagens.MENSAGEM_CONSULTA_AVISO_LISTA_CORTADA).toBe(
      'Mostrando os primeiros 200 itens. Use os filtros para ver o restante.',
    );
  });
});
