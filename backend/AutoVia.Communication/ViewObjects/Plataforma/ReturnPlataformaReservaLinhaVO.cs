using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Linha da lista de reservas da plataforma: a locadora e o veiculo (base) mais a reserva. Sem placa, sem cliente, sem
    /// funcionario e sem pagamento. Cada data vem com a irma Str em dd/MM/yyyy HH:mm (DateTime) ou dd/MM/yyyy (DateOnly).
    /// </summary>
    public class ReturnPlataformaReservaLinhaVO : ReturnPlataformaCompraLinhaVO
    {
        /// <summary>Id da reserva.</summary>
        public int IdReserva { get; set; }

        /// <summary>Codigo de exibicao da reserva (AV-00123).</summary>
        public string Codigo { get; set; } = string.Empty;

        /// <summary>Nome da categoria reservada.</summary>
        public string NomeCategoria { get; set; } = string.Empty;

        /// <summary>Data da reserva (filtro do periodo), texto ISO 8601 sem fuso.</summary>
        public DateTime DataReserva { get; set; }

        /// <summary>Data da reserva formatada em dd/MM/yyyy HH:mm.</summary>
        public string DataReservaStr { get; set; } = string.Empty;

        /// <summary>Retirada prevista, texto ISO 8601 sem fuso.</summary>
        public DateTime DataRetiradaPrevista { get; set; }

        /// <summary>Retirada prevista formatada em dd/MM/yyyy HH:mm.</summary>
        public string DataRetiradaPrevistaStr { get; set; } = string.Empty;

        /// <summary>Devolucao prevista, texto ISO 8601 sem fuso.</summary>
        public DateTime DataDevolucaoPrevista { get; set; }

        /// <summary>Devolucao prevista formatada em dd/MM/yyyy HH:mm.</summary>
        public string DataDevolucaoPrevistaStr { get; set; } = string.Empty;

        /// <summary>Diarias contratadas (dias entre a retirada e a devolucao previstas).</summary>
        public int Diarias { get; set; }

        /// <summary>Situacao gravada da reserva.</summary>
        public StatusReserva Situacao { get; set; }

        /// <summary>Valor estimado da reserva (valor de um registro, nunca soma).</summary>
        public decimal? ValorEstimado { get; set; }
    }
}
