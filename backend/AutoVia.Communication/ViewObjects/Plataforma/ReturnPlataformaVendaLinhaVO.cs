using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Linha da lista de vendas de seminovos da plataforma: a locadora e o veiculo (base) mais a venda. Sem placa, sem cliente,
    /// sem vendedor, sem nota fiscal e sem pagamento. A data da venda vem com a irma Str em dd/MM/yyyy.
    /// </summary>
    public class ReturnPlataformaVendaLinhaVO : ReturnPlataformaCompraLinhaVO
    {
        /// <summary>Id da venda.</summary>
        public int IdVenda { get; set; }

        /// <summary>Ano do modelo do veiculo vendido.</summary>
        public int AnoModelo { get; set; }

        /// <summary>Data da venda (filtro do periodo), formato yyyy-MM-dd.</summary>
        public DateOnly DataVenda { get; set; }

        /// <summary>Data da venda formatada em dd/MM/yyyy.</summary>
        public string DataVendaStr { get; set; } = string.Empty;

        /// <summary>Forma de pagamento da venda.</summary>
        public FormaPagamentoVenda FormaPagamento { get; set; }

        /// <summary>Estagio da documentacao da venda.</summary>
        public StatusDocumentacaoVenda StatusDocumentacao { get; set; }

        /// <summary>Valor da venda (valor de um registro, nunca soma).</summary>
        public decimal ValorVenda { get; set; }
    }
}
