namespace AutoVia.Communication.ViewObjects.Pagamento
{
    /// <summary>
    /// Resposta do aviso do Mercado Pago (P7-BE-03, RF-33; contrato pagamento-webhook v1): igual em todos os casos de 200
    /// (processado, repetido ou ignorado). O motivo vai so para o log; o Mercado Pago recebe apenas este corpo.
    /// </summary>
    public class ReturnWebhookPagamentoVO
    {
        /// <summary>Sempre verdadeiro: o aviso foi recebido e tratado.</summary>
        public bool Recebido { get; set; } = true;
    }
}
