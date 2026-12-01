import { describe, expect, it } from 'vitest';
import {
  mensagemCategoriaDescricaoTamanho,
  mensagemCategoriaNomeTamanho,
  mensagemPlataformaAcaoCategoria,
  MENSAGEM_PLATAFORMA_CONFIRMAR_TEXTO,
  MENSAGEM_PLATAFORMA_ERRO_REATIVAR_NOME_DUPLICADO,
  MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA,
  MENSAGEM_PLATAFORMA_FOTO_ENVIAR,
  MENSAGEM_PLATAFORMA_FOTO_FORMATO,
  MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA,
  MENSAGEM_PLATAFORMA_FOTO_REMOVER,
  MENSAGEM_PLATAFORMA_FOTO_REMOVIDA,
  MENSAGEM_PLATAFORMA_FOTO_SEM,
  MENSAGEM_PLATAFORMA_FOTO_TITULO,
  MENSAGEM_PLATAFORMA_FOTO_TROCAR,
  TEXTO_SERVIDOR_CATEGORIA_DESCRICAO_TAMANHO,
  TEXTO_SERVIDOR_CATEGORIA_EM_USO,
  TEXTO_SERVIDOR_CATEGORIA_NAO_ENCONTRADA,
  TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO,
  TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO,
  TEXTO_SERVIDOR_CATEGORIA_NOME_TAMANHO,
  TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA,
  TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA_PRECISAO,
} from '@/lib/mensagensPlataforma';
// Código-fonte do back-end lido como texto (Vite, ?raw): se a frase mudar lá, este teste falha.
import codigoServidor from '../../../backend/AutoVia.Helpers/ConstantsMessage.cs?raw';

/**
 * Os textos de erro das categorias são comparados com o que o servidor manda (ConstantsMessage.cs). Se a frase mudar lá
 * e não aqui, este teste falha e avisa. O 409 de nome repetido e o de categoria em uso são lidos pelo texto.
 */
describe('textos do servidor espelhados (origem: ConstantsMessage.cs)', () => {
  it.each([
    ['categoria não encontrada', TEXTO_SERVIDOR_CATEGORIA_NAO_ENCONTRADA],
    ['nome duplicado (409 de criar, editar e reativar)', TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO],
    ['em uso (409 de desativar)', TEXTO_SERVIDOR_CATEGORIA_EM_USO],
    ['nome obrigatório', TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO],
    ['nome com tamanho máximo (modelo)', TEXTO_SERVIDOR_CATEGORIA_NOME_TAMANHO],
    ['descrição com tamanho máximo (modelo)', TEXTO_SERVIDOR_CATEGORIA_DESCRICAO_TAMANHO],
    ['diária maior que zero', TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA],
    ['diária com precisão', TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA_PRECISAO],
  ])('o texto de %s continua igual no servidor', (_nome, texto) => {
    expect(codigoServidor).toContain(`"${texto}"`);
  });
});

describe('mensagens com limite (mesma frase do servidor)', () => {
  it('o nome e a descrição trazem o limite no lugar de {0}', () => {
    expect(mensagemCategoriaNomeTamanho(50)).toBe('O nome da categoria deve ter no máximo 50 caracteres.');
    expect(mensagemCategoriaDescricaoTamanho(200)).toBe('A descrição da categoria deve ter no máximo 200 caracteres.');
  });
});

describe('textos aprovados da foto da categoria (parte 2)', () => {
  it('são exatamente os da lista aprovada', () => {
    expect([
      MENSAGEM_PLATAFORMA_FOTO_TITULO,
      MENSAGEM_PLATAFORMA_FOTO_ENVIAR,
      MENSAGEM_PLATAFORMA_FOTO_TROCAR,
      MENSAGEM_PLATAFORMA_FOTO_REMOVER,
      MENSAGEM_PLATAFORMA_FOTO_FORMATO,
      MENSAGEM_PLATAFORMA_FOTO_SEM,
      MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA,
      MENSAGEM_PLATAFORMA_FOTO_REMOVIDA,
      MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA,
    ]).toEqual([
      'Foto da categoria',
      'Enviar foto',
      'Trocar foto',
      'Remover foto',
      'JPG ou PNG até 10 MB',
      'Sem foto, a página inicial mostra o ícone padrão.',
      'Foto atualizada.',
      'Foto removida.',
      'Salve a categoria e abra Editar para enviar a foto.',
    ]);
  });
});

describe('textos aprovados em 01/12 (desativar e reativar)', () => {
  it('a confirmação de desativar e a reativação recusada são exatamente os da aprovação', () => {
    expect(MENSAGEM_PLATAFORMA_CONFIRMAR_TEXTO).toBe(
      'Desativar esta categoria? Ela deixa de aparecer na página inicial, na busca e no cadastro de veículos. Você pode reativar depois.',
    );
    expect(MENSAGEM_PLATAFORMA_ERRO_REATIVAR_NOME_DUPLICADO).toBe(
      'Não é possível reativar: já existe uma categoria ativa com este nome.',
    );
  });
});

describe('mensagemPlataformaAcaoCategoria', () => {
  it('monta o nome acessível do botão da linha', () => {
    expect(mensagemPlataformaAcaoCategoria('Editar', 'SUV')).toBe('Editar categoria SUV');
    expect(mensagemPlataformaAcaoCategoria('Reativar', 'Sedan')).toBe('Reativar categoria Sedan');
  });
});
