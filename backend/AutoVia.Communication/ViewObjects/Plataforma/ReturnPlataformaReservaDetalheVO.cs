using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Detalhe de uma reserva da plataforma: a linha da lista mais o ano, a cor e a placa do veiculo, e a locacao originada (a de
    /// maior id entre as da reserva com exclusao logica nula; nula quando nao houver), com a situacao ATRASADA ja calculada.
    /// </summary>
    public class ReturnPlataformaReservaDetalheVO : ReturnPlataformaReservaLinhaVO
    {
        /// <summary>Ano do modelo do veiculo.</summary>
        public int AnoModelo { get; set; }

        /// <summary>Cor do veiculo (opcional).</summary>
        public string? Cor { get; set; }

        /// <summary>Placa do veiculo (so no detalhe).</summary>
        public string Placa { get; set; } = string.Empty;

        /// <summary>Id da locacao originada da reserva (nulo quando nao houver).</summary>
        public int? IdLocacaoOriginada { get; set; }

        /// <summary>Situacao da locacao originada, com ATRASADA calculada (nula quando nao houver locacao).</summary>
        public StatusLocacao? SituacaoLocacaoOriginada { get; set; }
    }
}
