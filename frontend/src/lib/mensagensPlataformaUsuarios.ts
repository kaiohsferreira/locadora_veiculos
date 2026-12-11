/**
 * Mensagens da área da plataforma para os usuários (administrador geral, fatia 2, etapas 2b e 2c). Reexportadas por
 * `@/lib/mensagens`. Seguem `textos_de_tela_etapas_2b_2c` do contrato plataforma-usuarios v1.
 *
 * Os textos iguais aos da Equipe (Todos, Ativos, Inativos, Todos os cargos, Cancelar) e aos da plataforma (Plataforma,
 * Fechar) não são repetidos aqui: a tela usa as constantes de `mensagensEquipe` e `mensagensPlataforma`.
 */
import { formatarNumero } from '@/lib/formatters';

// Menu e abas ----------------------------------------------------------------------

export const MENSAGEM_PLATAFORMA_USUARIOS = 'Usuários';
export const MENSAGEM_PLATAFORMA_ABA_FUNCIONARIOS = 'Funcionários';
export const MENSAGEM_PLATAFORMA_ABA_CLIENTES = 'Clientes';
/** Legenda das abas, só para leitor de tela. */
export const MENSAGEM_PLATAFORMA_ABAS_GRUPO = 'Usuários da plataforma';

// Funcionários ---------------------------------------------------------------------

export const MENSAGEM_FUNCIONARIOS_TITULO = 'Funcionários das locadoras';
export const MENSAGEM_FUNCIONARIOS_DESCRICAO =
  'Funcionários de todas as locadoras. Os dados pessoais aparecem só no mínimo necessário.';
export const MENSAGEM_FUNCIONARIOS_BUSCA = 'Buscar por nome, CPF completo ou e-mail completo';
export const MENSAGEM_FUNCIONARIOS_BOTAO_BUSCAR = 'Buscar';
export const MENSAGEM_FUNCIONARIOS_DICA_BUSCA =
  'Digite pelo menos 3 letras do nome, o CPF completo ou o e-mail completo.';
export const MENSAGEM_FUNCIONARIOS_FILTRO_LOCADORA = 'Todas as locadoras';

export const MENSAGEM_FUNCIONARIOS_COLUNA_FUNCIONARIO = 'Funcionário';
export const MENSAGEM_FUNCIONARIOS_COLUNA_CPF = 'CPF';
export const MENSAGEM_FUNCIONARIOS_COLUNA_CARGO = 'Cargo';
export const MENSAGEM_FUNCIONARIOS_COLUNA_LOCADORA = 'Locadora';
export const MENSAGEM_FUNCIONARIOS_COLUNA_SITUACAO = 'Situação';
export const MENSAGEM_FUNCIONARIOS_COLUNA_ACOES = 'Ações';
export const MENSAGEM_FUNCIONARIOS_ETIQUETA_ATIVO = 'Ativo';
export const MENSAGEM_FUNCIONARIOS_ETIQUETA_INATIVO = 'Inativo';
export const MENSAGEM_FUNCIONARIOS_ETIQUETA_LOCADORA_DESATIVADA = 'Locadora desativada';

export const MENSAGEM_FUNCIONARIOS_ACAO_DESATIVAR = 'Desativar acesso';
export const MENSAGEM_FUNCIONARIOS_ACAO_REATIVAR = 'Reativar acesso';
/** Nome acessível do botão da linha, ex.: "Desativar acesso de Marina Souza". */
export function mensagemFuncionarioAcao(acao: string, nome: string): string {
  return `${acao} de ${nome}`;
}

export const MENSAGEM_FUNCIONARIOS_CONFIRMAR_TITULO = 'Desativar acesso';
/** Texto da confirmação com o nome da pessoa. */
export function mensagemFuncionarioConfirmarDesativacao(nome: string): string {
  return `Desativar o acesso de ${nome}? A pessoa não consegue mais entrar em até 1 minuto. Nada é apagado. Você pode reativar depois.`;
}

export const MENSAGEM_FUNCIONARIOS_SUCESSO_DESATIVADO = 'Acesso desativado.';
export const MENSAGEM_FUNCIONARIOS_SUCESSO_REATIVADO = 'Acesso reativado.';
/** Aviso quando a consulta passou do teto de 100 linhas (`limiteAtingido`). */
export const MENSAGEM_FUNCIONARIOS_AVISO_TETO =
  'A lista mostra no máximo 100 funcionários por consulta. Use a busca ou os filtros para achar os demais.';

export const MENSAGEM_FUNCIONARIOS_VAZIO = 'Nenhum funcionário encontrado.';
export const MENSAGEM_FUNCIONARIOS_VAZIO_COM_FILTRO = 'Nenhum funcionário encontrado com esses filtros.';
export const MENSAGEM_FUNCIONARIOS_ERRO_LISTA = 'Não foi possível carregar os funcionários.';
/** Nome do item no resumo da paginação: "funcionário" para um, "funcionários" nos demais (inclusive zero). */
export function mensagemFuncionariosRodapeItens(total: number): string {
  return total === 1 ? 'funcionário' : 'funcionários';
}

// Clientes -------------------------------------------------------------------------

export const MENSAGEM_CLIENTES_TITULO = 'Clientes da plataforma';
/** Texto de apoio abaixo do título (protótipo aprovado em 11/12/2026; antes: "Busque um cliente para dar suporte. ..."). */
export const MENSAGEM_CLIENTES_DESCRICAO =
  'Clientes de todas as locadoras. Os dados pessoais aparecem só no mínimo necessário.';
/** Nota fixa abaixo da tabela de clientes (protótipo, aprovado em 11/12/2026). */
export const MENSAGEM_CLIENTES_NOTA_BLOQUEIO =
  'Cliente bloqueado não consegue entrar nem reservar em nenhuma locadora. Nada é apagado.';
export const MENSAGEM_CLIENTES_BUSCA = 'Buscar por CPF completo ou e-mail completo';
/** Orientação antes da primeira busca: nenhuma tabela e nenhum dado aparecem. */
export const MENSAGEM_CLIENTES_ORIENTACAO =
  'Busque um cliente pelo CPF completo ou pelo e-mail completo. Os dados aparecem só depois da busca.';
export const MENSAGEM_CLIENTES_DICA_BUSCA = 'Digite o CPF completo ou o e-mail completo.';

export const MENSAGEM_CLIENTES_COLUNA_CLIENTE = 'Cliente';
export const MENSAGEM_CLIENTES_COLUNA_CPF = 'CPF';
export const MENSAGEM_CLIENTES_COLUNA_CADASTRO = 'Cadastro';
export const MENSAGEM_CLIENTES_COLUNA_LOCADORAS = 'Locadoras';
export const MENSAGEM_CLIENTES_COLUNA_SITUACAO = 'Situação';
export const MENSAGEM_CLIENTES_COLUNA_ACOES = 'Ações';
export const MENSAGEM_CLIENTES_NENHUMA_LOCADORA = 'Nenhuma locadora';
export const MENSAGEM_CLIENTES_ETIQUETA_ATIVO = 'Ativo';
export const MENSAGEM_CLIENTES_ETIQUETA_BLOQUEADO = 'Bloqueado';

export const MENSAGEM_CLIENTES_ACAO_BLOQUEAR = 'Bloquear';
export const MENSAGEM_CLIENTES_ACAO_DESBLOQUEAR = 'Desbloquear';
/** Nome acessível do botão da linha, ex.: "Bloquear cliente Ana Lima". */
export function mensagemClienteAcao(acao: string, nome: string): string {
  return `${acao} cliente ${nome}`;
}

export const MENSAGEM_CLIENTES_CONFIRMAR_TITULO = 'Bloquear cliente';
/** Texto da confirmação de bloqueio com o nome do cliente (texto atualizado do contrato, sem pronome de gênero). */
export function mensagemClienteConfirmarBloqueio(nome: string): string {
  return `Bloquear ${nome}? A pessoa não consegue mais entrar nem recuperar a senha, em até 1 minuto. Reservas e locações já existentes não são canceladas. Você pode desbloquear depois.`;
}

export const MENSAGEM_CLIENTES_SUCESSO_BLOQUEADO = 'Cliente bloqueado.';
export const MENSAGEM_CLIENTES_SUCESSO_DESBLOQUEADO = 'Cliente desbloqueado.';

export const MENSAGEM_CLIENTES_VAZIO = 'Nenhum cliente encontrado para esta busca.';

/**
 * Total acima da tabela de clientes: "1 cliente", "4 clientes". A busca devolve a lista inteira (sem paginação), então o total
 * é a quantidade recebida. Novo em 11/12/2026 (protótipo PlClientes.html, linha do total).
 */
export function mensagemClientesTotal(total: number): string {
  return total === 1 ? '1 cliente' : `${formatarNumero(total)} clientes`;
}
export const MENSAGEM_CLIENTES_ERRO_BUSCA = 'Não foi possível buscar os clientes.';

/** Concordância das contagens de vínculos: singular para 1, plural nos demais (inclusive zero). */
export function mensagemVinculosAprovados(total: number): string {
  return total === 1 ? '1 aprovada' : `${formatarNumero(total)} aprovadas`;
}

export function mensagemVinculosPendentes(total: number): string {
  return total === 1 ? '1 pendente' : `${formatarNumero(total)} pendentes`;
}

export function mensagemVinculosRecusados(total: number): string {
  return total === 1 ? '1 recusada' : `${formatarNumero(total)} recusadas`;
}

/**
 * Resumo dos vínculos numa linha só: só as contagens maiores que zero, separadas por vírgula (ex.: "2 aprovadas, 1 pendente").
 * Três zeros: null (a tela mostra "Nenhuma locadora"). Sem "·": o desenho novo não usa esse separador.
 */
export function mensagemVinculosResumo(aprovados: number, pendentes: number, recusados: number): string | null {
  const partes: string[] = [];
  if (aprovados > 0) partes.push(mensagemVinculosAprovados(aprovados));
  if (pendentes > 0) partes.push(mensagemVinculosPendentes(pendentes));
  if (recusados > 0) partes.push(mensagemVinculosRecusados(recusados));
  return partes.length > 0 ? partes.join(', ') : null;
}

// Textos do servidor (espelho, onde o back-end já tem a frase) -----------------------

/** Mesma frase de ConstantsMessage.Cliente.cs (ErroClienteNaoEncontrada): o 404 da busca e do bloqueio. */
export const TEXTO_SERVIDOR_CLIENTE_NAO_ENCONTRADO = 'O cliente informado não foi encontrado.';
