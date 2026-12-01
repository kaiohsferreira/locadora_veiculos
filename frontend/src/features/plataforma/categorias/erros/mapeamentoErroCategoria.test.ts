import { describe, expect, it } from 'vitest';
import {
  MENSAGEM_ERRO_API_PADRAO,
  TEXTO_SERVIDOR_CATEGORIA_EM_USO,
  TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO,
  TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO,
} from '@/lib/mensagens';
import { ErroApi } from '@/types/api';
import { interpretarErroCategoria } from './mapeamentoErroCategoria';

function erroApi(status: number, mensagem: string, erros?: Record<string, string[]>): ErroApi {
  return new ErroApi({ status, mensagem, erros });
}

describe('interpretarErroCategoria: 409', () => {
  it('nome repetido vai para o campo Nome, sem aviso geral (a gaveta segue aberta)', () => {
    const resultado = interpretarErroCategoria(erroApi(409, TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO));

    expect(resultado.campos).toEqual({ nome: TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO });
    expect(resultado.aviso).toBeNull();
  });

  it('categoria em uso vai para o aviso geral com o texto do servidor', () => {
    const resultado = interpretarErroCategoria(erroApi(409, TEXTO_SERVIDOR_CATEGORIA_EM_USO));

    expect(resultado.campos).toEqual({});
    expect(resultado.aviso).toBe(TEXTO_SERVIDOR_CATEGORIA_EM_USO);
  });

  it('outro 409 vai para o aviso geral com a mensagem do cliente HTTP', () => {
    expect(interpretarErroCategoria(erroApi(409, 'Outro conflito.')).aviso).toBe('Outro conflito.');
  });
});

describe('interpretarErroCategoria: 400 por campo', () => {
  it('chaves do servidor (com maiúscula) vão para o campo do formulário', () => {
    const resultado = interpretarErroCategoria(
      erroApi(400, 'Alguns dados estão inválidos.', {
        Nome: ['Informe o nome da categoria.'],
        ValorDiariaBase: ['O valor da diária base deve ser maior que zero.'],
      }),
    );

    expect(resultado.campos).toEqual({
      nome: 'Informe o nome da categoria.',
      valorDiariaBase: 'O valor da diária base deve ser maior que zero.',
    });
    expect(resultado.aviso).toBeNull();
  });

  it('chave que não é campo do formulário vira aviso geral', () => {
    const resultado = interpretarErroCategoria(erroApi(400, 'Alguns dados estão inválidos.', { Outro: ['x'] }));

    expect(resultado.campos).toEqual({});
    expect(resultado.aviso).toBe('Alguns dados estão inválidos.');
  });
});

describe('interpretarErroCategoria: 400 sem mapa de erros (nome vazio depois da normalização)', () => {
  it('a frase de nome obrigatório vai para o campo Nome, sem aviso geral', () => {
    const resultado = interpretarErroCategoria(erroApi(400, TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO));

    expect(resultado.campos).toEqual({ nome: TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO });
    expect(resultado.aviso).toBeNull();
  });

  it('outra frase de 400 sem erros continua indo para o aviso geral', () => {
    const resultado = interpretarErroCategoria(erroApi(400, 'Alguns dados estão inválidos.'));

    expect(resultado.campos).toEqual({});
    expect(resultado.aviso).toBe('Alguns dados estão inválidos.');
  });

  it('com erros de campo conhecido, o campo do servidor tem prioridade sobre a frase de nome obrigatório', () => {
    const resultado = interpretarErroCategoria(
      erroApi(400, TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO, {
        ValorDiariaBase: ['O valor da diária base deve ser maior que zero.'],
      }),
    );

    expect(resultado.campos).toEqual({ valorDiariaBase: 'O valor da diária base deve ser maior que zero.' });
    expect(resultado.aviso).toBeNull();
  });
});

describe('interpretarErroCategoria: demais erros', () => {
  it('o que não é ErroApi vira a mensagem padrão, nunca o texto técnico', () => {
    const resultado = interpretarErroCategoria(new Error('TypeError: x is undefined'));

    expect(resultado.aviso).toBe(MENSAGEM_ERRO_API_PADRAO);
    expect(resultado.campos).toEqual({});
  });

  it('403 e 500 usam a mensagem que o cliente HTTP já preparou', () => {
    expect(interpretarErroCategoria(erroApi(403, 'Você não tem permissão para realizar esta ação.')).aviso).toBe(
      'Você não tem permissão para realizar esta ação.',
    );
  });
});
