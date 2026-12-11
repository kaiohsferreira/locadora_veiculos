/**
 * Etapas da reserva (checkout e confirmação), iguais nas duas telas do portal do cliente (protótipos Checkout.html e
 * Confirmacao.html). Texto novo do redesign, aprovado pelo Kaio com o protótipo em 11/12/2026.
 */
export const MENSAGENS_ETAPAS_RESERVA = {
  rotuloLista: 'Etapas da reserva',
  detalhesVeiculo: 'Detalhes do veículo',
  checkout: 'Checkout da reserva',
  confirmacao: 'Confirmação da reserva',
  /** Texto para leitor de tela de cada situação da etapa (a cor e o ícone não bastam). */
  descricoes: {
    concluida: 'concluída',
    atual: 'etapa atual',
    pendente: 'pendente',
  },
} as const;
