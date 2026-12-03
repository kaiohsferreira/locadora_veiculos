namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Detalhe de reserva projetado no banco: a linha da reserva mais o ano, a cor e a placa do veiculo. A placa so existe nos
    /// tipos de detalhe. A locacao originada vem em consulta propria (PlataformaLocacaoOriginadaLinha).
    /// </summary>
    public class PlataformaReservaDetalheLinha : PlataformaReservaLinha
    {
        /// <summary>Ano do modelo do veiculo.</summary>
        public int AnoModelo { get; set; }

        /// <summary>Cor do veiculo (opcional).</summary>
        public string? Cor { get; set; }

        /// <summary>Placa do veiculo (so no detalhe; nunca na lista nem como filtro).</summary>
        public string Placa { get; set; } = string.Empty;
    }
}
