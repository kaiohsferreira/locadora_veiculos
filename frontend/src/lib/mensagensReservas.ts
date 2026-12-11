/**
 * Mensagens da tela Minhas reservas (T-FE-03, protótipo Reservas.html). Reexportadas por `@/lib/mensagens`.
 * Textos que vêm do contrato reserva (ErroReserva*) não ficam aqui: a tela mostra o detail do ProblemDetails.
 */

// Página e cabeçalho ---------------------------------------------------------

export const MENSAGEM_RESERVAS_TITULO_PAGINA = 'Minhas reservas';
export const MENSAGEM_RESERVAS_DESCRICAO = 'Acompanhe suas reservas ativas e consulte o histórico.';

/** "Bem-vindo de volta, Marina Costa" (sem nome, só a saudação). */
export function mensagemReservasBoasVindas(nome: string): string {
  const nomeAparado = nome.trim();
  return nomeAparado ? `Bem-vindo de volta, ${nomeAparado}` : 'Bem-vindo de volta';
}

/**
 * Texto abaixo do título (Reservas.html): "Bem-vindo de volta, Marina Costa. Acompanhe suas reservas ativas e consulte o
 * histórico." Sem nome, começa direto em "Acompanhe". Valor novo, aprovado com o protótipo de 11/12/2026.
 */
export function mensagemReservasCabecalho(nome: string): string {
  const nomeAparado = nome.trim();
  const acompanhe = 'Acompanhe suas reservas ativas e consulte o histórico.';
  return nomeAparado ? `Bem-vindo de volta, ${nomeAparado}. ${acompanhe}` : acompanhe;
}

// Abas e atualização ---------------------------------------------------------

export const MENSAGEM_RESERVAS_NAVEGACAO = 'Navegação de reservas';
export const MENSAGEM_RESERVAS_ABA_ATIVAS = 'Ativas e próximas';
export const MENSAGEM_RESERVAS_ABA_HISTORICO = 'Histórico de locações';

export function mensagemReservasAtualizadoHoje(hora: string): string {
  return `Atualizado hoje às ${hora}`;
}

export function mensagemReservasAtualizadoEm(data: string, hora: string): string {
  return `Atualizado em ${data} às ${hora}`;
}

// Cartão da reserva ativa ----------------------------------------------------

export const MENSAGEM_RESERVAS_CODIGO_ROTULO = 'Código da reserva';
export const MENSAGEM_RESERVAS_COPIAR = 'Copiar código';
export const MENSAGEM_RESERVAS_COPIADO = 'Copiado!';
export const MENSAGEM_RESERVAS_COPIA_FALHOU = 'Não foi possível copiar o código. Selecione e copie manualmente.';

/** "Criada em 16/11/2026 14:22" (a data e a hora já vêm formatadas pelo back). */
export function mensagemReservasCriadaEm(dataHora: string): string {
  return `Criada em ${dataHora}`;
}

export const MENSAGEM_RESERVAS_ROTEIRO = 'Roteiro da reserva';
export const MENSAGEM_RESERVAS_RETIRADA = 'Retirada agendada';
export const MENSAGEM_RESERVAS_DEVOLUCAO = 'Devolução estimada';
export const MENSAGEM_RESERVAS_LOCADORA = 'Locadora';
export const MENSAGEM_RESERVAS_COMO_CHEGAR = 'Como chegar';
export const MENSAGEM_RESERVAS_COMO_CHEGAR_NOVA_ABA = ' (abre o mapa em outra aba)';

/** "1 diária" ou "4 diárias". */
export function mensagemReservasDiarias(quantidade: number): string {
  return quantidade === 1 ? '1 diária' : `${quantidade} diárias`;
}

/** "Placa BRA2E19" (a placa já vem formatada). */
export function mensagemReservasPlaca(placaFormatada: string): string {
  return `Placa ${placaFormatada}`;
}

/** Separador entre o local e a placa (ou as diárias) no cartão do histórico do celular. */
const SEPARADOR_LOCAL_HISTORICO = ', ';

/**
 * Última linha do cartão do histórico no celular (desenho 28). Com cidade e placa: "Rio de Janeiro - RJ, Placa GHI4J56".
 * Cidade sem placa: "São Paulo - SP, 3 diárias". Sem cidade, com placa: "Placa GHI4J56". Sem cidade nem placa: "3 diárias".
 * Textos vazios ou só com espaços contam como ausentes. Recebe a placa já formatada (formatarPlaca).
 */
export function mensagemReservasLocalOuDiarias(cidadeUf: string, placaFormatada: string, diarias: number): string {
  const cidade = cidadeUf.trim();
  const placa = placaFormatada.trim();
  const textoPlacaOuDiarias = placa === '' ? mensagemReservasDiarias(diarias) : mensagemReservasPlaca(placa);
  if (cidade === '') return textoPlacaOuDiarias;
  if (placa === '') return `${cidade}${SEPARADOR_LOCAL_HISTORICO}${mensagemReservasDiarias(diarias)}`;
  return `${cidade}${SEPARADOR_LOCAL_HISTORICO}${textoPlacaOuDiarias}`;
}

/** "18/10/2026 a 21/10/2026" (as datas já vêm formatadas). */
export function mensagemReservasPeriodoDatas(inicio: string, fim: string): string {
  return `${inicio} a ${fim}`;
}

/** "4 diárias × R$ 286,54" (o valor já vem formatado). */
export function mensagemReservasDiariaVezes(quantidade: number, valorDiaria: string): string {
  return `${mensagemReservasDiarias(quantidade)} × ${valorDiaria}`;
}

export const MENSAGEM_RESERVAS_CONDUTOR = 'Condutor';
export const MENSAGEM_RESERVAS_TITULAR = 'Titular da reserva';
export const MENSAGEM_RESERVAS_VALOR_ESTIMADO = 'Valor estimado';
/**
 * Linha abaixo do nome do veículo (Reservas.html): "SUV Compacto, ano do modelo 2025, azul". Categoria e cor vazias
 * saem da frase, sem vírgula sobrando. Substitui o separador "·" da frase anterior.
 */
export function mensagemReservasVeiculoLegenda(categoria: string, ano: number, cor: string | null): string {
  const partes = [categoria.trim(), `ano do modelo ${ano}`, cor?.trim() ?? ''];
  return partes.filter((parte) => parte !== '').join(', ');
}

// Cancelamento ---------------------------------------------------------------

export const MENSAGEM_RESERVAS_BOTAO_CANCELAR = 'Cancelar reserva';
export const MENSAGEM_RESERVAS_MANTER = 'Manter reserva';
export const MENSAGEM_RESERVAS_CANCELADA = 'Reserva cancelada.';
export const MENSAGEM_RESERVAS_CANCELAR_DESCRICAO = 'A reserva deixa de valer e não pode ser reativada.';

/** "Cancelar a reserva AV-00042?" */
export function mensagemReservasCancelarTitulo(codigo: string): string {
  return `Cancelar a reserva ${codigo}?`;
}

// Histórico ------------------------------------------------------------------

export const MENSAGEM_RESERVAS_HISTORICO_TITULO = 'Histórico de locações recentes';
export const MENSAGEM_RESERVAS_HISTORICO_DESCRICAO = 'Reservas concluídas e canceladas.';
export const MENSAGEM_RESERVAS_HISTORICO_BUSCA_FORM = 'Buscar no histórico de reservas';
export const MENSAGEM_RESERVAS_BUSCA_ROTULO = 'Filtrar por código ou modelo';
export const MENSAGEM_RESERVAS_BUSCA_PLACEHOLDER = 'Filtrar por código ou modelo...';
export const MENSAGEM_RESERVAS_BUSCA_BOTAO = 'Filtrar';
export const MENSAGEM_RESERVAS_LIMPAR_BUSCA = 'Limpar busca';
export const MENSAGEM_RESERVAS_TABELA_LEGENDA = 'Histórico de reservas';
export const MENSAGEM_RESERVAS_COLUNA_RESERVA = 'Reserva / data';
export const MENSAGEM_RESERVAS_COLUNA_VEICULO = 'Veículo e categoria';
export const MENSAGEM_RESERVAS_COLUNA_LOCADORA = 'Locadora';
export const MENSAGEM_RESERVAS_COLUNA_PERIODO = 'Período';
export const MENSAGEM_RESERVAS_COLUNA_VALOR = 'Valor estimado';
export const MENSAGEM_RESERVAS_COLUNA_STATUS = 'Status';
export const MENSAGEM_RESERVAS_RODAPE_ITENS = 'reservas';

// Estados --------------------------------------------------------------------

export const MENSAGEM_RESERVAS_VAZIO_ATIVAS_TITULO = 'Você não tem reservas ativas.';
export const MENSAGEM_RESERVAS_VAZIO_ATIVAS_DESCRICAO = 'Quando você reservar um veículo, ele aparece aqui.';
export const MENSAGEM_RESERVAS_BUSCAR_VEICULO = 'Buscar um veículo';
export const MENSAGEM_RESERVAS_VAZIO_HISTORICO_TITULO = 'Nenhuma reserva no histórico.';
export const MENSAGEM_RESERVAS_VAZIO_HISTORICO_DESCRICAO = 'Reservas concluídas e canceladas aparecem aqui.';
export const MENSAGEM_RESERVAS_BUSCA_VAZIA_TITULO = 'Nenhuma reserva encontrada.';
export const MENSAGEM_RESERVAS_ERRO_TITULO = 'Não foi possível carregar suas reservas.';
export const MENSAGEM_RESERVAS_ERRO_ATUALIZACAO =
  'Não foi possível atualizar a lista. Os dados abaixo podem estar desatualizados.';
