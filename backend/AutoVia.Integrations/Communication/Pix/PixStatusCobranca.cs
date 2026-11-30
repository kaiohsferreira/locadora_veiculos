namespace AutoVia.Integrations.Communication.Pix
{
    /// <summary>
    /// Status da cobranca PIX, independente do provedor. Mapeamento do Mercado Pago:
    /// pending = AGUARDANDO_PAGAMENTO, approved = PAGA, cancelled + expired = EXPIRADA,
    /// cancelled = CANCELADA, rejected = RECUSADA.
    /// OUTRO (P7-BE-03): status do Mercado Pago fora dos acima (refunded, in_process, charged_back, authorized...), so na
    /// consulta. Nao e pago e nao e encerrado. Nao reordene: o membro novo fica no fim.
    /// </summary>
    public enum PixStatusCobranca
    {
        AGUARDANDO_PAGAMENTO,
        PAGA,
        EXPIRADA,
        CANCELADA,
        RECUSADA,
        OUTRO
    }
}
