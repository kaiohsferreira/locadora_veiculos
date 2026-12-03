using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Detalhe de uma proposta de compra da plataforma: a linha da lista mais a placa e a cor do veiculo (so no detalhe), o valor
    /// da ultima parcela e a situacao ATUAL do veiculo, que nao e a situacao da proposta.
    /// </summary>
    public class ReturnPlataformaPropostaDetalheVO : ReturnPlataformaPropostaLinhaVO
    {
        /// <summary>Placa do veiculo (so no detalhe; nunca na lista nem como filtro).</summary>
        public string Placa { get; set; } = string.Empty;

        /// <summary>Cor do veiculo (opcional).</summary>
        public string? Cor { get; set; }

        /// <summary>Valor da ultima parcela (diferenca de centavos fica nela).</summary>
        public decimal ValorUltimaParcela { get; set; }

        /// <summary>Situacao atual do veiculo (a de agora, nao a da proposta).</summary>
        public StatusVeiculo StatusVeiculo { get; set; }
    }
}
