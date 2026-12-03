using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Linha de proposta de compra projetada no banco (lista fechada): so os campos que a lista da plataforma mostra. Sem
    /// cliente, sem vendedor, sem placa e sem pagamento. A data da proposta e a de criacao do registro.
    /// </summary>
    public class PlataformaPropostaLinha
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

        /// <summary>Marca do veiculo da proposta.</summary>
        public string MarcaVeiculo { get; set; } = string.Empty;

        /// <summary>Modelo do veiculo da proposta.</summary>
        public string ModeloVeiculo { get; set; } = string.Empty;

        /// <summary>Id da proposta de compra (IdPropostaCompra).</summary>
        public int IdPropostaCompra { get; set; }

        /// <summary>Ano do modelo do veiculo.</summary>
        public int AnoModelo { get; set; }

        /// <summary>Data de criacao da proposta (CreatedAt; filtro do periodo).</summary>
        public DateTime DataProposta { get; set; }

        /// <summary>Situacao gravada da proposta.</summary>
        public StatusPropostaCompra Situacao { get; set; }

        /// <summary>Valor do veiculo na proposta (rotulo da tela: valor do veiculo).</summary>
        public decimal ValorVenda { get; set; }

        /// <summary>Valor da entrada.</summary>
        public decimal ValorEntrada { get; set; }

        /// <summary>Quantidade de parcelas.</summary>
        public int NumeroParcelas { get; set; }

        /// <summary>Valor de cada parcela.</summary>
        public decimal ValorParcela { get; set; }
    }
}
