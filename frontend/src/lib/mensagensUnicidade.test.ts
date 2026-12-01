import { describe, expect, it } from 'vitest';
import { escolherCampoDoConflito } from '@/features/clientes/cadastro/fluxoCadastro';
import { interpretarErroFuncionario } from '@/features/equipe/erros/mapeamentoErroEquipe';
import { interpretarErroCadastroLocadora } from '@/features/locadoras/cadastro/mapeamentoErroLocadora';
import {
  MENSAGEM_CADASTRO_EMAIL_JA_CADASTRADO,
  MENSAGEM_EQUIPE_EMAIL_JA_CADASTRADO,
  MENSAGEM_LOCADORA_EMAIL_JA_CADASTRADO,
  MENSAGEM_LOCADORA_RESPONSAVEL_EMAIL_JA_CADASTRADO,
} from '@/lib/mensagens';
import { ErroApi } from '@/types/api';
// Código-fonte do back-end lido como texto (Vite, ?raw): se a frase mudar lá, este teste falha.
import codigoCliente from '../../../backend/AutoVia.Helpers/ConstantsMessage.Cliente.cs?raw';
import codigoEquipe from '../../../backend/AutoVia.Helpers/ConstantsMessage.Equipe.cs?raw';
import codigoLocadora from '../../../backend/AutoVia.Helpers/ConstantsMessage.Locadora.cs?raw';

/** Texto de `public const string NOME = "texto";` no arquivo do back-end. Falha com o nome se a constante sumir. */
function textoDoServidor(codigo: string, nome: string): string {
  const achado = new RegExp(`const string ${nome} = "([^"]+)";`).exec(codigo);
  if (achado === null) throw new Error(`Constante ${nome} não encontrada no back-end.`);
  return achado[1];
}

const TEXTO_CLIENTE = textoDoServidor(codigoCliente, 'ErroClienteEmailDuplicado');
const TEXTO_EQUIPE = textoDoServidor(codigoEquipe, 'ErroEquipeEmailDuplicado');
const TEXTO_RESPONSAVEL = textoDoServidor(codigoLocadora, 'ErroLocadoraResponsavelEmailDuplicado');
const TEXTO_EMPRESA = textoDoServidor(codigoLocadora, 'ErroLocadoraEmailDuplicado');

describe('textos de e-mail em uso do servidor (origem: ConstantsMessage.*.cs)', () => {
  it('o texto do cliente é o que a tela de cadastro do cliente já espera', () => {
    expect(TEXTO_CLIENTE).toBe(MENSAGEM_CADASTRO_EMAIL_JA_CADASTRADO);
  });

  it('o texto da equipe é o que a gaveta de funcionário espera', () => {
    expect(TEXTO_EQUIPE).toBe(MENSAGEM_EQUIPE_EMAIL_JA_CADASTRADO);
  });

  it('o texto do responsável é diferente do texto do e-mail da empresa', () => {
    expect(TEXTO_RESPONSAVEL).not.toBe(TEXTO_EMPRESA);
  });
});

describe('cada texto real do servidor vai para o campo certo', () => {
  it('cliente: ErroClienteEmailDuplicado vai para o campo de e-mail (não CPF nem CNH)', () => {
    expect(escolherCampoDoConflito(TEXTO_CLIENTE)).toBe('email');
  });

  it('equipe: ErroEquipeEmailDuplicado vai para o campo de e-mail, sem aviso geral', () => {
    const resultado = interpretarErroFuncionario(new ErroApi({ status: 409, mensagem: TEXTO_EQUIPE }), {
      ehPropriaConta: false,
    });
    expect(resultado).toEqual({ campos: { email: MENSAGEM_EQUIPE_EMAIL_JA_CADASTRADO }, aviso: null });
  });

  it('responsável: ErroLocadoraResponsavelEmailDuplicado vai para a etapa 2, campo de e-mail', () => {
    const resultado = interpretarErroCadastroLocadora(new ErroApi({ status: 409, mensagem: TEXTO_RESPONSAVEL }));
    expect(resultado.erros).toEqual([
      { etapa: 2, campo: 'email', mensagem: MENSAGEM_LOCADORA_RESPONSAVEL_EMAIL_JA_CADASTRADO },
    ]);
  });

  it('responsável: o texto do responsável nunca cai na etapa 1 (e-mail da empresa)', () => {
    const resultado = interpretarErroCadastroLocadora(new ErroApi({ status: 409, mensagem: TEXTO_RESPONSAVEL }));
    expect(resultado.erros.some((erro) => erro.etapa === 1)).toBe(false);
  });

  it('empresa: ErroLocadoraEmailDuplicado vai para a etapa 1, campo de e-mail, e nunca para a etapa 2', () => {
    const resultado = interpretarErroCadastroLocadora(new ErroApi({ status: 409, mensagem: TEXTO_EMPRESA }));
    expect(resultado.erros).toEqual([{ etapa: 1, campo: 'email', mensagem: MENSAGEM_LOCADORA_EMAIL_JA_CADASTRADO }]);
  });
});
