import { MENSAGENS_VISTORIA } from './mensagensVistoria';
import { mensagemReservasDiarias } from './mensagensReservas';

/**
 * Mensagens da tela "Minhas locações" do cliente (tela 27, T-FE-02). Os textos aprovados pelo Kaio em 26/11/2026 seguem
 * valendo, exceto os que o protótipo do redesign (Locacoes.html, 11/12/2026) mudou: caixa de frase ("Locação ativa",
 * "Nova reserva", "Tempo restante para devolução"), sem "·" e sem caixa alta. Reexportadas por `@/lib/mensagens`.
 */

// Cabeçalho e navegação ------------------------------------------------------

export const MENSAGEM_LOCACOES_TITULO_PAGINA = 'Minhas locações';
export const MENSAGEM_LOCACOES_DESCRICAO =
  'Acompanhe suas locações em andamento, o prazo de devolução e consulte o histórico.';
export const MENSAGEM_LOCACOES_NOVA_RESERVA = 'Nova reserva';
export const MENSAGEM_LOCACOES_NAVEGACAO = 'Navegação de locações';
export const MENSAGEM_LOCACOES_ABA_ANDAMENTO = 'Em andamento';
export const MENSAGEM_LOCACOES_ABA_HISTORICO = 'Histórico';

/** Nome do roteiro da locação para leitor de tela (a linha do tempo não tem título visível). */
export const MENSAGEM_LOCACOES_ROTEIRO = 'Roteiro da locação';

/** "Locação em andamento" (uma) ou "Locações em andamento" (mais de uma). Usado só como título para leitor de tela. */
export function mensagemLocacoesCabecalhoAtivas(quantidade: number): string {
  return quantidade === 1 ? 'Locação em andamento' : 'Locações em andamento';
}

// Estados da lista -----------------------------------------------------------

export const MENSAGEM_LOCACOES_VAZIO_ANDAMENTO_TITULO = 'Você não tem locações em andamento.';
export const MENSAGEM_LOCACOES_VAZIO_ANDAMENTO_DESCRICAO = 'Quando você retirar um veículo, a locação aparece aqui.';
export const MENSAGEM_LOCACOES_VAZIO_HISTORICO_TITULO = 'Nenhuma locação no histórico.';
export const MENSAGEM_LOCACOES_VAZIO_HISTORICO_DESCRICAO = 'Locações encerradas e canceladas aparecem aqui.';
export const MENSAGEM_LOCACOES_VER_RESERVAS = 'Ver minhas reservas';
export const MENSAGEM_LOCACOES_ERRO_TITULO = 'Não foi possível carregar suas locações.';
/** Texto do erro da lista quando não há resposta do servidor ou ele falhou (500): aprovado em 26/11/2026 (ERRO-1). */
export const MENSAGEM_LOCACOES_ERRO_LISTA = 'Não foi possível carregar suas locações agora. Tente novamente em instantes.';
/** Rodapé da paginação, com o total: "{n} locações" (aprovado em 26/11/2026). */
export const MENSAGEM_LOCACOES_RODAPE_ITENS = 'locações';

// Últimas locações (dentro da aba Em andamento) ------------------------------

export const MENSAGEM_LOCACOES_ULTIMAS_TITULO = 'Últimas locações do histórico';
export const MENSAGEM_LOCACOES_ULTIMAS_DESCRICAO = 'Suas últimas locações encerradas ou canceladas.';

/** Link para a aba Histórico (Locacoes.html: "Ver todas as 2 locações"). */
export function mensagemLocacoesVerTodas(total: number): string {
  return `Ver todas as ${total} locações`;
}

// Tabela de locações encerradas ----------------------------------------------

export const MENSAGEM_LOCACOES_TABELA_LEGENDA = 'Locações encerradas e canceladas';
export const MENSAGEM_LOCACOES_COLUNA_VEICULO = 'Veículo';
export const MENSAGEM_LOCACOES_COLUNA_RETIRADA = 'Retirada';
export const MENSAGEM_LOCACOES_COLUNA_DEVOLUCAO = 'Devolução';
export const MENSAGEM_LOCACOES_COLUNA_SITUACAO = 'Situação';
/** Valor de uma locação sem total (em andamento ou cancelada), na coluna "Valor total" (Locacoes.html). */
export const MENSAGEM_LOCACOES_SEM_VALOR = 'Sem valor';

// Cartão da locação em andamento ---------------------------------------------

export const MENSAGEM_LOCACOES_SITUACAO_ATIVA = 'Locação ativa';
export const MENSAGEM_LOCACOES_SITUACAO_ATRASADA = 'Locação atrasada';

/** "Locação nº 12" e "Reserva AV-00042": o código da reserva de origem, sem texto novo além de "Reserva". */
export function mensagemLocacoesCodigoReserva(codigo: string): string {
  return `Reserva ${codigo}`;
}

/**
 * Linha abaixo do nome do veículo (Locacoes.html): "Hatch Compacto, 2025, cinza, placa BRA6I23". Categoria, cor e placa
 * vazias saem da frase, sem vírgula sobrando. A placa já vem formatada.
 */
export function mensagemLocacoesVeiculoLegenda(categoria: string, ano: number, cor: string | null, placa: string): string {
  const partes = [categoria.trim(), String(ano), cor?.trim() ?? '', placa.trim() ? `placa ${placa.trim()}` : ''];
  return partes.filter((parte) => parte !== '').join(', ');
}

/** "SUV Compacto, placa BRA2E19": categoria e placa, sem ano nem cor (linha do veículo na tabela e no histórico). */
export function mensagemLocacoesCategoriaPlaca(categoria: string, placa: string): string {
  const partes = [categoria.trim(), placa.trim() ? `placa ${placa.trim()}` : ''];
  return partes.filter((parte) => parte !== '').join(', ');
}

export const MENSAGEM_LOCACOES_RETIRADA_EFETUADA = 'Retirada efetuada';
export const MENSAGEM_LOCACOES_DEVOLUCAO_PREVISTA = 'Devolução prevista';
export const MENSAGEM_LOCACOES_VALOR_TOTAL = 'Valor total';
export const MENSAGEM_LOCACOES_KM_RETIRADA = MENSAGENS_VISTORIA.kmSaida;
export const MENSAGEM_LOCACOES_COMBUSTIVEL_RETIRADA = 'Combustível na retirada';
export const MENSAGEM_LOCACOES_COMBUSTIVEL_NAO_INFORMADO = MENSAGENS_VISTORIA.semCombustivel;
export const MENSAGEM_LOCACOES_DIARIA = 'Diária';

/** "R$ 119,90 (4 diárias)": a diária já formatada e a quantidade de diárias. */
export function mensagemLocacoesDiaria(valorDiariaFormatado: string, diarias: number): string {
  return `${valorDiariaFormatado} (${mensagemReservasDiarias(diarias)})`;
}

/** "98%" e, só quando for 100%, "98% (cheio)" conforme o nível. */
export function mensagemLocacoesCombustivel(percentual: string, cheio: boolean): string {
  return cheio ? `${percentual} (cheio)` : percentual;
}

/** "Progresso da locação: 65% percorrido" (a barra mostra esse texto, visível e para leitor de tela). */
export function mensagemLocacoesProgresso(percentual: number): string {
  return `Progresso da locação: ${percentual}% percorrido`;
}

// Cronômetro -----------------------------------------------------------------

export const MENSAGEM_LOCACOES_CRONOMETRO_TITULO = 'Tempo restante para devolução';
export const MENSAGEM_LOCACOES_PRAZO_VENCIDO = 'Prazo de devolução vencido. O atraso pode gerar cobrança extra.';
export const MENSAGEM_LOCACOES_DENTRO_DO_PRAZO = 'Dentro do prazo';

/** "Tolerância: 59 min" (linha própria, sem "•"); sem tolerância da categoria, não há linha (devolve null). */
export function mensagemLocacoesTolerancia(toleranciaMinutos: number | null): string | null {
  // == null: chave ausente na resposta (undefined) também é "sem tolerância", e não "undefined min".
  if (toleranciaMinutos == null) return null;
  return `Tolerância: ${toleranciaMinutos} min`;
}

/** Texto para leitor de tela do tempo restante (a contagem em segundos não é anunciada a cada segundo). */
export function mensagemLocacoesFaltam(dias: number, horas: number, minutos: number): string {
  return `Faltam ${dias} dia(s), ${horas} hora(s) e ${minutos} minuto(s) para a devolução.`;
}

/** Rótulos dos quatro blocos do cronômetro: o nome completo, e o curto só no celular (com o nome completo para leitor). */
export const MENSAGEM_LOCACOES_UNIDADES_CRONOMETRO = {
  dias: { longo: 'Dias', curto: 'Dias' },
  horas: { longo: 'Horas', curto: 'Hrs' },
  minutos: { longo: 'Minutos', curto: 'Min' },
  segundos: { longo: 'Segundos', curto: 'Seg' },
} as const;

// Histórico ------------------------------------------------------------------

/** Título da aba Histórico (lista completa, com paginação). */
export const MENSAGEM_LOCACOES_HISTORICO_TITULO = 'Histórico';
export const MENSAGEM_LOCACOES_HISTORICO_DESCRICAO = 'Suas últimas locações encerradas ou canceladas.';
