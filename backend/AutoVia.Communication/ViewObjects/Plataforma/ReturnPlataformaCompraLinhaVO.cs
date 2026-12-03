namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Base das linhas das listas de compras da plataforma: a locadora (id, nome, cidade, UF, se esta desativada) e o veiculo
    /// (marca e modelo). Nenhum dado de pessoa, de pagamento, de caucao, de nota fiscal, de chassi ou de renavam.
    /// </summary>
    public class ReturnPlataformaCompraLinhaVO
    {
        /// <summary>Id da locadora do registro (IdLocadora; nunca a operadora).</summary>
        public int IdLocadora { get; set; }

        /// <summary>Nome fantasia da locadora.</summary>
        public string NomeLocadora { get; set; } = string.Empty;

        /// <summary>Cidade da locadora.</summary>
        public string CidadeLocadora { get; set; } = string.Empty;

        /// <summary>UF da locadora.</summary>
        public string UfLocadora { get; set; } = string.Empty;

        /// <summary>Verdadeiro quando a locadora esta desativada (exclusao logica da empresa, que continua aparecendo com etiqueta).</summary>
        public bool LocadoraDesativada { get; set; }

        /// <summary>Marca do veiculo.</summary>
        public string MarcaVeiculo { get; set; } = string.Empty;

        /// <summary>Modelo do veiculo.</summary>
        public string ModeloVeiculo { get; set; } = string.Empty;
    }
}
