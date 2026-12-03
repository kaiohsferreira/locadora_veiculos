using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Linha da lista de propostas de compra da plataforma: a locadora e o veiculo (base) mais a proposta. Sem placa, sem cliente,
    /// sem vendedor e sem pagamento. A data da proposta e a de criacao do registro, com a irma Str em dd/MM/yyyy HH:mm. Os
    /// valores sao de um registro (valor do veiculo, entrada e parcela), nunca soma.
    /// </summary>
    public class ReturnPlataformaPropostaLinhaVO : ReturnPlataformaCompraLinhaVO
    {
        /// <summary>Id da proposta de compra.</summary>
        public int IdPropostaCompra { get; set; }

        /// <summary>Ano do modelo do veiculo da proposta.</summary>
        public int AnoModelo { get; set; }

        /// <summary>Data da proposta (criacao do registro, com hora local; filtro do periodo), texto ISO 8601 sem fuso.</summary>
        public DateTime DataProposta { get; set; }

        /// <summary>Data da proposta formatada em dd/MM/yyyy HH:mm.</summary>
        public string DataPropostaStr { get; set; } = string.Empty;

        /// <summary>Situacao da proposta (ENVIADA, ACEITA, RECUSADA ou CANCELADA).</summary>
        public StatusPropostaCompra Situacao { get; set; }

        /// <summary>Valor do veiculo na proposta (rotulo da tela: valor do veiculo).</summary>
        public decimal ValorVenda { get; set; }

        /// <summary>Valor da entrada da proposta.</summary>
        public decimal ValorEntrada { get; set; }

        /// <summary>Quantidade de parcelas da proposta.</summary>
        public int NumeroParcelas { get; set; }

        /// <summary>Valor de cada parcela (a ultima pode diferir em centavos; so no detalhe).</summary>
        public decimal ValorParcela { get; set; }
    }
}
