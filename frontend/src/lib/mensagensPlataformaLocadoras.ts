/**
 * Mensagens da área da plataforma para as locadoras (administrador geral, fatia 2, etapa 2a). Reexportadas por
 * `@/lib/mensagens`. Seguem a lista `textos_de_tela_etapa_2a` do contrato plataforma-locadoras v1.
 *
 * Os textos iguais aos de categorias (Desativar, Reativar, Situação, Ações, Veículos, Ativa, Desativada, Todas, Ativas,
 * Desativadas, Cancelar, Fechar, Plataforma) não são repetidos aqui: a tela usa as constantes de `mensagensPlataforma`.
 */
import { formatarNumero } from '@/lib/formatters';

// Menu e títulos ---------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_LOCADORAS = 'Locadoras';
export const MENSAGEM_PLATAFORMA_TITULO_LOCADORAS = 'Locadoras da plataforma';
export const MENSAGEM_PLATAFORMA_DESCRICAO_LOCADORAS =
  'Todas as locadoras cadastradas, com a situação e os números de cada uma.';

// Busca e filtro -----------------------------------------------------------------

export const MENSAGEM_LOCADORAS_BUSCA = 'Buscar por nome ou CNPJ';
/** Legenda do grupo de filtros, só para leitor de tela. */
export const MENSAGEM_LOCADORAS_FILTRO_GRUPO = 'Situação das locadoras';

// Tabela ---------------------------------------------------------------------------

export const MENSAGEM_LOCADORAS_COLUNA_LOCADORA = 'Locadora';
export const MENSAGEM_LOCADORAS_COLUNA_CNPJ = 'CNPJ';
/** Rótulo do campo Cidade na gaveta de detalhes (a coluna saiu da tabela). */
export const MENSAGEM_LOCADORAS_ROTULO_CIDADE = 'Cidade';
export const MENSAGEM_LOCADORAS_COLUNA_CADASTRO = 'Cadastro';
export const MENSAGEM_LOCADORAS_COLUNA_EQUIPE = 'Equipe';
/** Nome do item no resumo da paginação: "locadora" para uma, "locadoras" nos demais (inclusive zero). */
export function mensagemLocadorasRodapeItens(total: number): string {
  return total === 1 ? 'locadora' : 'locadoras';
}

/**
 * Texto ao lado do número do total no cabeçalho, ex.: "locadoras, 12 ativas". Com 1 locadora: "locadora, 1 ativa". O número
 * do total fica na tela, em destaque; aqui vai só a palavra e a contagem de ativas (ambas do total da plataforma).
 */
export function mensagemLocadorasCabecalhoTexto(total: number, ativas: number): string {
  const palavraLocadora = total === 1 ? 'locadora' : 'locadoras';
  const contagemAtivas = ativas === 1 ? '1 ativa' : `${formatarNumero(ativas)} ativas`;
  return `${palavraLocadora}, ${contagemAtivas}`;
}

// Ações da linha -------------------------------------------------------------------


/** Nome acessível do botão Detalhes da linha, ex.: "Detalhes da locadora Atlas". */
export function mensagemLocadoraAcaoDetalhes(nome: string): string {
  return `Detalhes da locadora ${nome}`;
}

/** Nome acessível dos botões Desativar e Reativar da linha, ex.: "Desativar locadora Atlas". */
export function mensagemLocadoraAcao(acao: string, nome: string): string {
  return `${acao} locadora ${nome}`;
}

// Gaveta de detalhe ------------------------------------------------------------------

export const MENSAGEM_LOCADORAS_GAVETA_TITULO = 'Detalhes da locadora';
export const MENSAGEM_LOCADORAS_GAVETA_DADOS = 'Dados da locadora';
export const MENSAGEM_LOCADORAS_GAVETA_CONTATO = 'Contato';
export const MENSAGEM_LOCADORAS_GAVETA_ENDERECO = 'Endereço';
export const MENSAGEM_LOCADORAS_GAVETA_NUMEROS = 'Números da locadora';
export const MENSAGEM_LOCADORAS_ROTULO_RAZAO_SOCIAL = 'Razão social';
export const MENSAGEM_LOCADORAS_ROTULO_NOME_FANTASIA = 'Nome fantasia';
export const MENSAGEM_LOCADORAS_ROTULO_EMAIL = 'E-mail';
export const MENSAGEM_LOCADORAS_ROTULO_TELEFONE = 'Telefone';
export const MENSAGEM_LOCADORAS_NUMERO_FUNCIONARIOS_ATIVOS = 'Funcionários ativos';
export const MENSAGEM_LOCADORAS_NUMERO_FUNCIONARIOS_INATIVOS = 'Funcionários inativos';
export const MENSAGEM_LOCADORAS_NUMERO_CLIENTES_APROVADOS = 'Clientes aprovados';
export const MENSAGEM_LOCADORAS_NUMERO_RESERVAS = 'Reservas em andamento';
export const MENSAGEM_LOCADORAS_NUMERO_LOCACOES = 'Locações em andamento';

// Confirmação de desativação ----------------------------------------------------------

export const MENSAGEM_LOCADORAS_CONFIRMAR_TITULO = 'Desativar locadora';

/** Frase fixa do fim da confirmação. */
export const MENSAGEM_LOCADORAS_CONFIRMAR_FECHAMENTO = 'Você pode reativar depois.';
/** Frase no lugar dos números quando não há reserva nem locação em andamento. */
export const MENSAGEM_LOCADORAS_CONFIRMAR_SEM_ABERTOS = 'Não há reservas nem locações em andamento.';
/** Consequência quando há mais de um item somado (reservas e locações). */
export const MENSAGEM_LOCADORAS_CONFIRMAR_CONSEQUENCIA_PLURAL =
  'Elas não são canceladas, mas ninguém da locadora poderá atendê-las até você reativar.';
/** Consequência quando só existe um item somado (uma reserva ou uma locação). */
export const MENSAGEM_LOCADORAS_CONFIRMAR_CONSEQUENCIA_SINGULAR =
  'Ela não é cancelada, mas ninguém da locadora poderá atendê-la até você reativar.';

/** Primeira frase da confirmação: o nome da locadora e o que a desativação faz com o acesso e a busca. */
export function mensagemLocadoraConfirmarAbertura(nome: string): string {
  return `Desativar ${nome}? A equipe perde o acesso em até 1 minuto e os veículos saem da busca.`;
}

/** Contagem de reservas: "1 reserva" para um, "N reservas" nos demais (inclusive zero). */
export function mensagemLocadoraContagemReservas(total: number): string {
  return total === 1 ? '1 reserva' : `${formatarNumero(total)} reservas`;
}

/** Contagem de locações: "1 locação" para uma, "N locações" nos demais (inclusive zero). */
export function mensagemLocadoraContagemLocacoes(total: number): string {
  return total === 1 ? '1 locação' : `${formatarNumero(total)} locações`;
}

/**
 * Confirmação de desativar, com as reservas e as locações em andamento lidas do detalhe. Sem nenhuma (0 e 0), a frase
 * "Não há..." no lugar dos números e sem a consequência. Com alguma, a contagem com singular para 1; a consequência vira
 * singular quando o total somado é 1.
 */
export function mensagemLocadoraConfirmarTexto(nome: string, reservas: number, locacoes: number): string {
  const abertura = mensagemLocadoraConfirmarAbertura(nome);
  if (reservas === 0 && locacoes === 0) {
    return `${abertura} ${MENSAGEM_LOCADORAS_CONFIRMAR_SEM_ABERTOS} ${MENSAGEM_LOCADORAS_CONFIRMAR_FECHAMENTO}`;
  }
  const consequencia =
    reservas + locacoes === 1
      ? MENSAGEM_LOCADORAS_CONFIRMAR_CONSEQUENCIA_SINGULAR
      : MENSAGEM_LOCADORAS_CONFIRMAR_CONSEQUENCIA_PLURAL;
  // Só entra na frase a contagem que não é zero: "Há 2 reservas em andamento.", "Há 1 locação em andamento.".
  const partes: string[] = [];
  if (reservas > 0) partes.push(mensagemLocadoraContagemReservas(reservas));
  if (locacoes > 0) partes.push(mensagemLocadoraContagemLocacoes(locacoes));
  const contagem = `Há ${partes.join(' e ')} em andamento.`;
  return `${abertura} ${contagem} ${consequencia} ${MENSAGEM_LOCADORAS_CONFIRMAR_FECHAMENTO}`;
}

// Painel de detalhe (redesign de 11/12/2026, protótipo PlLocadoras.html) ---------------------

/** Botão de desativar no painel de detalhe (de interface; antes era só "Desativar", na linha). */
export const MENSAGEM_LOCADORAS_BOTAO_DESATIVAR = 'Desativar locadora';
/** Texto acima do botão Desativar no painel, do protótipo aprovado. */
export const MENSAGEM_LOCADORAS_PAINEL_AVISO_DESATIVAR =
  'Ao desativar, a equipe perde o acesso em até 1 minuto e os veículos saem da busca. Reservas e locações em andamento não são canceladas, mas ninguém da locadora poderá atendê-las até você reativar.';

// Avisos ---------------------------------------------------------------------------------

export const MENSAGEM_LOCADORAS_SUCESSO_DESATIVADA = 'Locadora desativada.';
export const MENSAGEM_LOCADORAS_SUCESSO_REATIVADA = 'Locadora reativada.';

// Vazio e erro ----------------------------------------------------------------------------

export const MENSAGEM_LOCADORAS_VAZIO = 'Nenhuma locadora encontrada.';
export const MENSAGEM_LOCADORAS_VAZIO_COM_FILTRO = 'Nenhuma locadora encontrada com esses filtros.';
export const MENSAGEM_LOCADORAS_ERRO_LISTA = 'Não foi possível carregar as locadoras.';
export const MENSAGEM_LOCADORAS_ERRO_DETALHE = 'Não foi possível carregar os dados da locadora.';

// Textos do servidor (espelho; o teste mensagensPlataformaLocadoras.test.ts confere os que já existem no back-end) ------

/** Mesma frase de ConstantsMessage (ErroClienteLocadoraEmpresaNaoEncontrada), que a rota da plataforma reaproveita. */
export const TEXTO_SERVIDOR_LOCADORA_NAO_ENCONTRADA = 'A locadora informada não foi encontrada.';
/**
 * Espelho da frase do 409 da locadora operadora (ConstantsMessage.PlataformaLocadora.cs, vale para desativar e para reativar).
 * A tela não usa esta constante: mostra a frase que vem do servidor. Ela existe para os testes de clique simularem a resposta
 * e para o teste de espelho.
 */
export const TEXTO_SERVIDOR_OPERADORA_NAO_DESATIVA = 'A situação da locadora operadora da plataforma não pode ser alterada.';
