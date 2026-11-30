namespace AutoVia.Helpers
{
    /// <summary>
    /// Mensagens do aviso (webhook) do Mercado Pago que da baixa automatica da cobranca PIX (P7-BE-03, RF-33; contrato
    /// pagamento-webhook v1). As tres primeiras vao ao Mercado Pago (ProblemDetails); as demais sao so de log, com os
    /// argumentos da cobranca e do pagamento no provedor, sem dado pessoal, assinatura ou corpo do aviso. Arquivo parcial
    /// da ConstantsMessage.
    /// </summary>
    public static partial class ConstantsMessage
    {
        // --- Respostas ao aviso (ProblemDetails; so o Mercado Pago recebe) ---
        public const string ErroWebhookPagamentoAssinaturaInvalida = "Assinatura do aviso de pagamento inválida ou ausente.";
        public const string ErroWebhookPagamentoAvisoInvalido = "O aviso de pagamento está incompleto ou inválido.";
        public const string ErroWebhookPagamentoIndisponivel = "Não foi possível conferir o aviso de pagamento agora. Tente novamente em instantes.";

        // --- Log do aviso (so log; texto de log segue o precedente de 17/11/2026) ---
        public const string ErroWebhookPagamento = "Erro ao processar o aviso de pagamento do Mercado Pago.";
        public const string LogWebhookPagamentoAssinaturaRecusada = "Aviso de pagamento recusado: assinatura inválida ou ausente (motivo {0}).";
        public const string LogWebhookPagamentoBaixado = "Aviso de pagamento: cobrança {0} baixada por PIX (pagamento {1} no provedor).";
        public const string LogWebhookPagamentoJaPago = "Aviso de pagamento repetido: a cobrança {0} já estava paga.";
        public const string LogWebhookPagamentoIgnorado = "Aviso de pagamento ignorado: cobrança {0}, pagamento {1} no provedor, motivo {2}.";
        public const string LogWebhookPagamentoDivergente = "Aviso de pagamento com divergência: cobrança {0}, pagamento {1} no provedor, motivo {2}. Tratar à mão.";
        public const string LogWebhookPagamentoSemDataDeAprovacao = "Aviso de pagamento: o provedor não informou a data de aprovação da cobrança {0}; vale a data de hoje.";
        public const string LogWebhookPagamentoAvisoInvalido = "Aviso de pagamento com assinatura válida e número do pagamento ausente ou inválido.";
        public const string LogPixEstadoNaoMapeado = "Estado não mapeado do provedor PIX: pagamento {0} no provedor, estado {1}. O cancelamento não foi enviado.";
    }
}
