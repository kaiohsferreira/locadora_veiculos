import { describe, expect, it } from 'vitest';
import {
  MENSAGEM_VERIFICACAO_DESCRICAO,
  MENSAGEM_VERIFICACAO_DESCRICAO_EQUIPE,
  MENSAGEM_VERIFICACAO_SECAO_PEDIDO,
  MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE,
  MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO,
  MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO_EQUIPE,
} from './mensagensVerificacao';

describe('textos da verificação de cadastros na visão da equipe da plataforma', () => {
  it('a verificação de cadastros tem as três versões da equipe da plataforma', () => {
    expect(MENSAGEM_VERIFICACAO_DESCRICAO_EQUIPE).toBe(
      'Cadastros que pediram acesso às locadoras. Só cadastro aprovado permite reservar.',
    );
    expect(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO_EQUIPE).toBe('Os pedidos de cadastro das locadoras aparecem aqui.');
    expect(MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE).toBe('Pedido na locadora');
  });

  it('as versões da equipe são diferentes das versões de hoje da locadora', () => {
    expect(MENSAGEM_VERIFICACAO_DESCRICAO_EQUIPE).not.toBe(MENSAGEM_VERIFICACAO_DESCRICAO);
    expect(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO_EQUIPE).not.toBe(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO);
    expect(MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE).not.toBe(MENSAGEM_VERIFICACAO_SECAO_PEDIDO);
  });

  it('os textos de hoje da verificação continuam exatamente os mesmos', () => {
    expect(MENSAGEM_VERIFICACAO_DESCRICAO).toBe('Cadastros que pediram acesso à sua locadora. Só cadastro aprovado permite reservar.');
    expect(MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO).toBe('Os pedidos de cadastro da sua locadora aparecem aqui.');
    expect(MENSAGEM_VERIFICACAO_SECAO_PEDIDO).toBe('Pedido na sua locadora');
  });
});
