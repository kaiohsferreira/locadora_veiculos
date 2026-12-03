namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Detalhe de locacao projetado no banco: a linha da locacao mais o ano, a cor, a placa e a quilometragem do veiculo. A placa
    /// so existe nos tipos de detalhe.
    /// </summary>
    public class PlataformaLocacaoDetalheLinha : PlataformaLocacaoLinha
    {
        /// <summary>Ano do modelo do veiculo.</summary>
        public int AnoModelo { get; set; }

        /// <summary>Cor do veiculo (opcional).</summary>
        public string? Cor { get; set; }

        /// <summary>Placa do veiculo (so no detalhe; nunca na lista nem como filtro).</summary>
        public string Placa { get; set; } = string.Empty;

        /// <summary>Quilometragem na saida.</summary>
        public int KmSaida { get; set; }

        /// <summary>Quilometragem na chegada (nula enquanto a locacao nao foi devolvida).</summary>
        public int? KmChegada { get; set; }
    }
}
