using AutoVia.Communication.Enums;

namespace AutoVia.Core.RepositoriesInterface
{
    /// <summary>
    /// Detalhe de proposta projetado no banco: a linha da proposta mais a placa, a cor, o valor da ultima parcela e a situacao atual
    /// do veiculo. A placa so existe nos tipos de detalhe.
    /// </summary>
    public class PlataformaPropostaDetalheLinha : PlataformaPropostaLinha
    {
        /// <summary>Placa do veiculo (so no detalhe; nunca na lista nem como filtro).</summary>
        public string Placa { get; set; } = string.Empty;

        /// <summary>Cor do veiculo (opcional).</summary>
        public string? Cor { get; set; }

        /// <summary>Valor da ultima parcela.</summary>
        public decimal ValorUltimaParcela { get; set; }

        /// <summary>Situacao atual do veiculo (a de agora).</summary>
        public StatusVeiculo StatusVeiculo { get; set; }
    }
}
