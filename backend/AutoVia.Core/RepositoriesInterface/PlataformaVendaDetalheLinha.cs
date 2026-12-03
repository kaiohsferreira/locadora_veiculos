using AutoVia.Communication.Enums;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Detalhe de venda projetado no banco: a linha da venda mais a placa, a cor e a situacao atual do veiculo. A placa so existe
    /// nos tipos de detalhe.
    /// </summary>
    public class PlataformaVendaDetalheLinha : PlataformaVendaLinha
    {
        /// <summary>Placa do veiculo (so no detalhe; nunca na lista nem como filtro).</summary>
        public string Placa { get; set; } = string.Empty;

        /// <summary>Cor do veiculo (opcional).</summary>
        public string? Cor { get; set; }

        /// <summary>Situacao atual do veiculo (a de agora, nao a da venda).</summary>
        public StatusVeiculo StatusVeiculo { get; set; }
    }
}
