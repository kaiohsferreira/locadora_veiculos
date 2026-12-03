using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Linha da lista de locacoes da plataforma: a locadora e o veiculo (base) mais a locacao. Sem placa, sem cliente, sem caucao,
    /// sem vistoria e sem cobranca extra. A situacao ATRASADA e calculada pelo servico. Cada data vem com a irma Str.
    /// </summary>
    public class ReturnPlataformaLocacaoLinhaVO : ReturnPlataformaCompraLinhaVO
    {
        /// <summary>Id da locacao.</summary>
        public int IdLocacao { get; set; }

        /// <summary>Id da reserva de origem (nulo quando a locacao nao veio de reserva).</summary>
        public int? IdReserva { get; set; }

        /// <summary>Codigo de exibicao da reserva de origem (AV-00123), nulo quando nao houver reserva.</summary>
        public string? CodigoReserva { get; set; }

        /// <summary>Data e hora da retirada, texto ISO 8601 sem fuso.</summary>
        public DateTime DataRetirada { get; set; }

        /// <summary>Retirada formatada em dd/MM/yyyy HH:mm.</summary>
        public string DataRetiradaStr { get; set; } = string.Empty;

        /// <summary>Devolucao prevista, texto ISO 8601 sem fuso.</summary>
        public DateTime DataDevolucaoPrevista { get; set; }

        /// <summary>Devolucao prevista formatada em dd/MM/yyyy HH:mm.</summary>
        public string DataDevolucaoPrevistaStr { get; set; } = string.Empty;

        /// <summary>Devolucao efetiva, texto ISO 8601 sem fuso (nula enquanto a locacao nao foi devolvida).</summary>
        public DateTime? DataDevolucaoEfetiva { get; set; }

        /// <summary>Devolucao efetiva formatada em dd/MM/yyyy HH:mm (vazia quando nula).</summary>
        public string DataDevolucaoEfetivaStr { get; set; } = string.Empty;

        /// <summary>Situacao exibida: ATRASADA quando a regra de atraso vale (a data da devolucao prevista mais a hora da retirada ja passaram, com o mesmo agora do filtro).</summary>
        public StatusLocacao Situacao { get; set; }

        /// <summary>Valor da diaria contratada.</summary>
        public decimal ValorDiaria { get; set; }

        /// <summary>Total de UMA locacao (nulo enquanto nao apurado). Nunca soma.</summary>
        public decimal? ValorTotal { get; set; }
    }
}
