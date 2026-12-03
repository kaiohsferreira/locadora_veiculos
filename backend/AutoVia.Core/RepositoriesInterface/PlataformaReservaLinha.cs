using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Linha de reserva projetada no banco (lista fechada): so os campos que a lista da plataforma mostra. Sem cliente, sem
    /// funcionario, sem placa e sem pagamento.
    /// </summary>
    public class PlataformaReservaLinha
    {
        /// <summary>Id da locadora (nunca a operadora).</summary>
        public int IdLocadora { get; set; }

        /// <summary>Nome fantasia da locadora.</summary>
        public string NomeLocadora { get; set; } = string.Empty;

        /// <summary>Cidade da locadora.</summary>
        public string CidadeLocadora { get; set; } = string.Empty;

        /// <summary>UF da locadora.</summary>
        public string UfLocadora { get; set; } = string.Empty;

        /// <summary>Verdadeiro quando a locadora esta desativada (Ativo falso).</summary>
        public bool LocadoraDesativada { get; set; }

        /// <summary>Marca do veiculo reservado.</summary>
        public string MarcaVeiculo { get; set; } = string.Empty;

        /// <summary>Modelo do veiculo reservado.</summary>
        public string ModeloVeiculo { get; set; } = string.Empty;

        /// <summary>Id da reserva (IdReserva).</summary>
        public int IdReserva { get; set; }

        /// <summary>Data da reserva (filtro do periodo).</summary>
        public DateTime DataReserva { get; set; }

        /// <summary>Data e hora previstas para a retirada.</summary>
        public DateTime DataRetiradaPrevista { get; set; }

        /// <summary>Data e hora previstas para a devolucao.</summary>
        public DateTime DataDevolucaoPrevista { get; set; }

        /// <summary>Nome da categoria reservada.</summary>
        public string NomeCategoria { get; set; } = string.Empty;

        /// <summary>Situacao gravada da reserva.</summary>
        public StatusReserva Situacao { get; set; }

        /// <summary>Valor estimado da reserva (valor de um registro, nunca soma).</summary>
        public decimal? ValorEstimado { get; set; }
    }
}
