/**
 * Mensagens da área da plataforma (administrador geral, fatia 1, parte 1: categorias). Reexportadas por `@/lib/mensagens`.
 *
 * Os textos de erro e de validação do servidor (ErroCategoria* em ConstantsMessage.cs) estão aqui com a mesma grafia, e o
 * teste `mensagensPlataforma.test.ts` confere que continuam iguais ao arquivo do back-end. Os textos de interface que não
 * vieram na proposta aprovada estão marcados como "de interface".
 */

import { formatarNumero } from '@/lib/formatters';

// Menu e títulos ---------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_CATEGORIAS = 'Categorias';
export const MENSAGEM_PLATAFORMA_TITULO_CATEGORIAS = 'Categorias de veículos';
export const MENSAGEM_PLATAFORMA_DESCRICAO_CATEGORIAS =
  'Cadastre e organize as categorias usadas por todas as locadoras.';

// Botões e ações ---------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_BOTAO_NOVA = 'Nova categoria';
export const MENSAGEM_PLATAFORMA_ACAO_EDITAR = 'Editar';
export const MENSAGEM_PLATAFORMA_ACAO_DESATIVAR = 'Desativar';
export const MENSAGEM_PLATAFORMA_ACAO_REATIVAR = 'Reativar';
export const MENSAGEM_PLATAFORMA_BOTAO_SALVAR = 'Salvar';
export const MENSAGEM_PLATAFORMA_BOTAO_CANCELAR = 'Cancelar';
/** De interface: texto do botão que fecha a gaveta (leitor de tela). */
export const MENSAGEM_PLATAFORMA_FECHAR = 'Fechar';

/** Nome acessível do botão da linha, ex.: "Editar categoria SUV". */
export function mensagemPlataformaAcaoCategoria(acao: string, nome: string): string {
  return `${acao} categoria ${nome}`;
}

// Filtro de situação -------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_FILTRO_TODAS = 'Todas';
export const MENSAGEM_PLATAFORMA_FILTRO_ATIVAS = 'Ativas';
export const MENSAGEM_PLATAFORMA_FILTRO_DESATIVADAS = 'Desativadas';
/** De interface: legenda do grupo de filtros, só para leitor de tela. */
export const MENSAGEM_PLATAFORMA_FILTRO_GRUPO = 'Situação das categorias';

// Tabela ---------------------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_COLUNA_NOME = 'Nome';
export const MENSAGEM_PLATAFORMA_COLUNA_DESCRICAO = 'Descrição';
export const MENSAGEM_PLATAFORMA_COLUNA_DIARIA = 'Diária base';
export const MENSAGEM_PLATAFORMA_COLUNA_SITUACAO = 'Situação';
export const MENSAGEM_PLATAFORMA_COLUNA_VEICULOS = 'Veículos';
export const MENSAGEM_PLATAFORMA_COLUNA_ACOES = 'Ações';
export const MENSAGEM_PLATAFORMA_ETIQUETA_ATIVA = 'Ativa';
export const MENSAGEM_PLATAFORMA_ETIQUETA_DESATIVADA = 'Desativada';
export const MENSAGEM_PLATAFORMA_VAZIO = 'Nenhuma categoria cadastrada.';
export const MENSAGEM_PLATAFORMA_VAZIO_COM_FILTRO = 'Nenhuma categoria nesta situação.';

// Formulário (gaveta) ----------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR = 'Editar categoria';
export const MENSAGEM_PLATAFORMA_ROTULO_NOME = 'Nome';
export const MENSAGEM_PLATAFORMA_ROTULO_DESCRICAO = 'Descrição';
export const MENSAGEM_PLATAFORMA_ROTULO_DIARIA = 'Diária base (R$)';
export const MENSAGEM_PLATAFORMA_AJUDA_DIARIA = 'Valor de referência. O preço cobrado é o de cada veículo.';

// Confirmação de desativação --------------------------------------------------------

export const MENSAGEM_PLATAFORMA_CONFIRMAR_TITULO = 'Desativar categoria';
export const MENSAGEM_PLATAFORMA_CONFIRMAR_TEXTO =
  'Desativar esta categoria? Ela deixa de aparecer na página inicial, na busca e no cadastro de veículos. Você pode reativar depois.';

// Sucessos ---------------------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_SUCESSO_SALVA = 'Categoria salva.';
export const MENSAGEM_PLATAFORMA_SUCESSO_DESATIVADA = 'Categoria desativada.';
export const MENSAGEM_PLATAFORMA_SUCESSO_REATIVADA = 'Categoria reativada.';

// Foto da categoria (parte 2) -------------------------------------------------------------

/** Textos novos da foto da categoria, na lista aprovada pelo dono do projeto (plano P6 a P9). */
export const MENSAGEM_PLATAFORMA_FOTO_TITULO = 'Foto da categoria';
export const MENSAGEM_PLATAFORMA_FOTO_ENVIAR = 'Enviar foto';
export const MENSAGEM_PLATAFORMA_FOTO_TROCAR = 'Trocar foto';
export const MENSAGEM_PLATAFORMA_FOTO_REMOVER = 'Remover foto';
export const MENSAGEM_PLATAFORMA_FOTO_FORMATO = 'JPG ou PNG até 10 MB';
export const MENSAGEM_PLATAFORMA_FOTO_SEM = 'Sem foto, a página inicial mostra o ícone padrão.';
export const MENSAGEM_PLATAFORMA_FOTO_ATUALIZADA = 'Foto atualizada.';
export const MENSAGEM_PLATAFORMA_FOTO_REMOVIDA = 'Foto removida.';
export const MENSAGEM_PLATAFORMA_FOTO_ORIENTACAO_NOVA = 'Salve a categoria e abra Editar para enviar a foto.';

// Erros da tela -----------------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_ERRO_LISTA = 'Não foi possível carregar as categorias.';
/** Reativação recusada porque outra categoria ativa já usa o nome (a leitura é pelo texto do 409, como na parte 1). */
export const MENSAGEM_PLATAFORMA_ERRO_REATIVAR_NOME_DUPLICADO =
  'Não é possível reativar: já existe uma categoria ativa com este nome.';

// Textos do servidor (ConstantsMessage.cs, classe ConstantsMessage) -------------------

export const TEXTO_SERVIDOR_CATEGORIA_NAO_ENCONTRADA = 'A categoria informada não foi encontrada.';
export const TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO = 'Já existe uma categoria ativa com este nome.';
export const TEXTO_SERVIDOR_CATEGORIA_EM_USO = 'Não é possível desativar a categoria: há veículos ativos nela.';
export const TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO = 'Informe o nome da categoria.';
/** Modelo com {0}: o limite entra no lugar (ver `mensagemCategoriaNomeTamanho`). */
export const TEXTO_SERVIDOR_CATEGORIA_NOME_TAMANHO = 'O nome da categoria deve ter no máximo {0} caracteres.';
/** Modelo com {0}: o limite entra no lugar (ver `mensagemCategoriaDescricaoTamanho`). */
export const TEXTO_SERVIDOR_CATEGORIA_DESCRICAO_TAMANHO = 'A descrição da categoria deve ter no máximo {0} caracteres.';
export const TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA = 'O valor da diária base deve ser maior que zero.';
export const TEXTO_SERVIDOR_CATEGORIA_VALOR_DIARIA_PRECISAO =
  'O valor da diária base deve ter no máximo 8 dígitos inteiros e 2 casas decimais.';

/** "O nome da categoria deve ter no máximo 50 caracteres." (mesma frase do servidor). */
export function mensagemCategoriaNomeTamanho(maximo: number): string {
  return TEXTO_SERVIDOR_CATEGORIA_NOME_TAMANHO.replace('{0}', String(maximo));
}

/** "A descrição da categoria deve ter no máximo 200 caracteres." (mesma frase do servidor). */
export function mensagemCategoriaDescricaoTamanho(maximo: number): string {
  return TEXTO_SERVIDOR_CATEGORIA_DESCRICAO_TAMANHO.replace('{0}', String(maximo));
}

// Visão da plataforma (de interface, redesign de 11/12/2026) -------------------------------

/** Apoio da linha "Propostas aguardando resposta" (de interface). */
export const MENSAGEM_PLATAFORMA_VISAO_APOIO_PROPOSTAS = 'Propostas de compra de seminovos sem retorno da locadora';

// Nota de uso da categoria (painel de editar e de ver) --------------------------

/**
 * Nota do painel: quantos veículos ativos usam a categoria e em quantas locadoras. Zero veículo: "Nenhum veículo usa esta
 * categoria.". Singular só para 1 (veículo e locadora); o verbo acompanha os veículos. Exemplos: "1 veículo de 1 locadora
 * usa esta categoria.", "604 veículos de 11 locadoras usam esta categoria.". Os números vêm do servidor; só a frase é montada.
 */
export function mensagemPlataformaNotaUsoCategoria(veiculos: number, locadoras: number): string {
  if (veiculos === 0) return 'Nenhum veículo usa esta categoria.';
  const palavraVeiculo = veiculos === 1 ? 'veículo' : 'veículos';
  const palavraLocadora = locadoras === 1 ? 'locadora' : 'locadoras';
  const verbo = veiculos === 1 ? 'usa' : 'usam';
  return `${formatarNumero(veiculos)} ${palavraVeiculo} de ${formatarNumero(locadoras)} ${palavraLocadora} ${verbo} esta categoria.`;
}
