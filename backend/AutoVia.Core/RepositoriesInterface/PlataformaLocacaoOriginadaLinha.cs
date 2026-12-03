using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Locacao originada de uma reserva, projetada no banco: so id, situacao gravada e datas que o servico usa para calcular
    /// ATRASADA. Sem cliente, sem pagamento e sem placa.
    /// </summary>
    public class PlataformaLocacaoOriginadaLinha
    {
        /// <summary>Id da locacao (IdLocacao).</summary>
        public int IdLocacao { get; set; }

        /// <summary>Situacao gravada da locacao (o calculo de ATRASADA e do servico).</summary>
        public StatusLocacao Situacao { get; set; }

        /// <summary>Data e hora da retirada.</summary>
        public DateTime DataRetirada { get; set; }

        /// <summary>Data e hora previstas para a devolucao.</summary>
        public DateTime DataDevolucaoPrevista { get; set; }
    }
}
