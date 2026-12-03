namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Detalhe de uma locacao da plataforma: a linha da lista mais o ano, a cor, a placa e a quilometragem do veiculo.
    /// </summary>
    public class ReturnPlataformaLocacaoDetalheVO : ReturnPlataformaLocacaoLinhaVO
    {
        /// <summary>Ano do modelo do veiculo.</summary>
        public int AnoModelo { get; set; }

        /// <summary>Cor do veiculo (opcional).</summary>
        public string? Cor { get; set; }

        /// <summary>Placa do veiculo (so no detalhe).</summary>
        public string Placa { get; set; } = string.Empty;

        /// <summary>Quilometragem na saida.</summary>
        public int KmSaida { get; set; }

        /// <summary>Quilometragem na chegada (nula enquanto a locacao nao foi devolvida).</summary>
        public int? KmChegada { get; set; }
    }
}
