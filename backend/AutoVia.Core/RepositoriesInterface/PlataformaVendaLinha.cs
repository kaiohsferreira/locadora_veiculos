using AutoVia.Communication.Enums;
using System;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Linha de venda de seminovo projetada no banco (lista fechada): so os campos que a lista da plataforma mostra. Sem cliente,
    /// sem vendedor, sem nota fiscal, sem pagamento, sem placa e sem chassi ou renavam.
    /// </summary>
    public class PlataformaVendaLinha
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

        /// <summary>Marca do veiculo vendido.</summary>
        public string MarcaVeiculo { get; set; } = string.Empty;

        /// <summary>Modelo do veiculo vendido.</summary>
        public string ModeloVeiculo { get; set; } = string.Empty;

        /// <summary>Id da venda (IdVenda).</summary>
        public int IdVenda { get; set; }

        /// <summary>Ano do modelo do veiculo.</summary>
        public int AnoModelo { get; set; }

        /// <summary>Data da venda (filtro do periodo).</summary>
        public DateOnly DataVenda { get; set; }

        /// <summary>Forma de pagamento da venda.</summary>
        public FormaPagamentoVenda FormaPagamento { get; set; }

        /// <summary>Estagio da documentacao da venda.</summary>
        public StatusDocumentacaoVenda StatusDocumentacao { get; set; }

        /// <summary>Valor da venda (valor de um registro, nunca soma).</summary>
        public decimal ValorVenda { get; set; }
    }
}
