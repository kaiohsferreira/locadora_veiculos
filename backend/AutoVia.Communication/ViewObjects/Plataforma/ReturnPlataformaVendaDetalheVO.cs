using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Detalhe de uma venda da plataforma: a linha da lista mais a placa e a cor do veiculo (so no detalhe) e a situacao ATUAL do
    /// veiculo, que nao e a situacao da venda.
    /// </summary>
    public class ReturnPlataformaVendaDetalheVO : ReturnPlataformaVendaLinhaVO
    {
        /// <summary>Placa do veiculo (so no detalhe; nunca na lista nem como filtro).</summary>
        public string Placa { get; set; } = string.Empty;

        /// <summary>Cor do veiculo (opcional).</summary>
        public string? Cor { get; set; }

        /// <summary>Situacao atual do veiculo (a de agora, nao a da venda).</summary>
        public StatusVeiculo StatusVeiculo { get; set; }
    }
}
