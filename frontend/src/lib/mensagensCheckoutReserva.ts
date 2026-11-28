import { MENSAGENS_DETALHE_VEICULO } from './mensagensDetalheVeiculo';
import {
  MENSAGEM_RESERVAS_CODIGO_ROTULO,
  MENSAGEM_RESERVAS_TITULO_PAGINA,
  MENSAGEM_RESERVAS_VALOR_ESTIMADO,
  mensagemReservasDiarias,
} from './mensagensReservas';

export const MENSAGENS_CHECKOUT_RESERVA = {
  ...MENSAGENS_DETALHE_VEICULO,
  titulo: 'Checkout da reserva',
  voltarDetalhe: 'Voltar ao veículo',
  selecionado: 'Veículo selecionado',
  extrato: 'Extrato da locação',
  pagamento: 'Pagamento',
  semCobranca: 'A confirmação da reserva não gera cobrança.',
  naoSelecionado: 'Selecione as datas de retirada e devolução no detalhe do veículo.',
  confirmar: 'Confirmar reserva',
  enviando: 'Confirmando reserva…',
  verificarAntesDeRepetir: 'Confira em Minhas reservas se o pedido foi registrado antes de tentar novamente.',
  criada: 'Reserva criada',
  codigo: MENSAGEM_RESERVAS_CODIGO_ROTULO,
  status: 'Status',
  statusReserva: { ATIVA: 'Ativa' },
  valorEstimado: MENSAGEM_RESERVAS_VALOR_ESTIMADO,
  semEstimativa: 'Estimativa indisponível',
  minhasReservas: MENSAGEM_RESERVAS_TITULO_PAGINA,
  numeroDiarias: mensagemReservasDiarias,
} as const;
