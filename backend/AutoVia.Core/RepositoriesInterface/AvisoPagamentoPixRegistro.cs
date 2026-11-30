namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Dados do aviso do Mercado Pago ja conferidos no provedor (GET /v1/payments/{id}) que a baixa automatica aplica (P7-BE-03,
    /// RF-33; contrato pagamento-webhook v1). Montado pelo servico, que traduz o status do provedor para ProvedorAprovou, para o
    /// Core nao depender de AutoVia.Integrations.
    /// </summary>
    public sealed class AvisoPagamentoPixRegistro
    {
        /// <summary>Id do pagamento no provedor (so digitos), comparado com o id_transacao gravado na cobranca.</summary>
        public string IdTransacao { get; set; } = string.Empty;

        /// <summary>Verdadeiro quando o provedor diz approved (status PAGA).</summary>
        public bool ProvedorAprovou { get; set; }

        /// <summary>Valor do pagamento no provedor, comparado com o valor da cobranca.</summary>
        public decimal Valor { get; set; }

        /// <summary>external_reference do pagamento no provedor (PAG-{id} com ou sem sufixo, ou CAUCAO-RES-n); nulo quando nao veio.</summary>
        public string? Referencia { get; set; }

        /// <summary>Data da aprovacao no provedor, em hora local; nulo quando nao veio (o servico usa a data de hoje).</summary>
        public DateTime? PagoEm { get; set; }
    }
}
