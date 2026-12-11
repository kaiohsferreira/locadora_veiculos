import { MENSAGENS_DETALHE_VEICULO } from './mensagensDetalheVeiculo';
import {
  MENSAGEM_RESERVAS_TITULO_PAGINA,
  mensagemReservasDiariaVezes,
  mensagemReservasDiarias,
} from './mensagensReservas';

export const MENSAGENS_CHECKOUT_RESERVA = {
  ...MENSAGENS_DETALHE_VEICULO,
  titulo: 'Checkout da reserva',
  voltarDetalhe: 'Voltar ao veículo',
  selecionado: 'Veículo selecionado',
  /** Ao lado do preço da diária, na faixa do veículo. */
  porDia: '/ dia',
  condutor: 'Condutor principal',
  nomeCompleto: 'Nome completo',
  /** Quando a sessão não traz nome do cliente. */
  semNome: '—',
  extrato: 'Extrato da locação',
  /** Linhas do extrato com as datas (antes: "Retirada" e "Devolução" no cartão do veículo). */
  dataRetirada: 'Data de retirada',
  dataDevolucao: 'Data de devolução',
  pagamento: 'Pagamento',
  semCobranca: 'A confirmação da reserva não gera cobrança.',
  naoSelecionado: 'Selecione as datas de retirada e devolução no detalhe do veículo.',
  confirmar: 'Confirmar reserva',
  enviando: 'Confirmando reserva…',
  verificarAntesDeRepetir: 'Confira em Minhas reservas se o pedido foi registrado antes de tentar novamente.',
  minhasReservas: MENSAGEM_RESERVAS_TITULO_PAGINA,
  numeroDiarias: mensagemReservasDiarias,
  /** Linha do extrato com as diárias e a diária: "4 diárias × R$ 249,90". */
  diariasVezesValor: mensagemReservasDiariaVezes,
} as const;
