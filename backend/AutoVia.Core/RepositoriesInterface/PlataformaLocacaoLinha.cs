using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Linha de locacao projetada no banco (lista fechada): so os campos que a lista da plataforma mostra. Sem cliente, sem
    /// funcionario, sem placa, sem caucao, sem vistoria e sem cobranca extra. A situacao ATRASADA e calculada pelo servico.
    /// </summary>
    public class PlataformaLocacaoLinha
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

        /// <summary>Marca do veiculo locado.</summary>
        public string MarcaVeiculo { get; set; } = string.Empty;

        /// <summary>Modelo do veiculo locado.</summary>
        public string ModeloVeiculo { get; set; } = string.Empty;

        /// <summary>Id da locacao (IdLocacao).</summary>
        public int IdLocacao { get; set; }

        /// <summary>Id da reserva de origem (nulo quando a locacao nao veio de reserva).</summary>
        public int? IdReserva { get; set; }

        /// <summary>Data e hora da retirada (filtro do periodo).</summary>
        public DateTime DataRetirada { get; set; }

        /// <summary>Data e hora previstas para a devolucao.</summary>
        public DateTime DataDevolucaoPrevista { get; set; }

        /// <summary>Data e hora da devolucao efetiva (nula enquanto a locacao nao foi devolvida).</summary>
        public DateTime? DataDevolucaoEfetiva { get; set; }

        /// <summary>Situacao gravada da locacao (sem o calculo de ATRASADA, que e do servico).</summary>
        public StatusLocacao Situacao { get; set; }

        /// <summary>Valor da diaria contratada.</summary>
        public decimal ValorDiaria { get; set; }

        /// <summary>Total de UMA locacao (nulo enquanto nao apurado). Nunca soma de locacoes.</summary>
        public decimal? ValorTotal { get; set; }
    }
}
