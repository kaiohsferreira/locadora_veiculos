using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Filtro da lista de propostas de compra da plataforma: locadora, situacao (nome do enum; ausente = todas as quatro), periodo
    /// pela data de criacao da proposta e a janela da pagina. Sem campo de cliente, de placa ou de valor. Validado por
    /// FiltroPlataformaPropostaVOValidator.
    /// </summary>
    public class FiltroPlataformaPropostaVO : FiltroPlataformaComprasVO
    {
        /// <summary>Situacao da proposta (opcional). Nulo = todas.</summary>
        public StatusPropostaCompra? Situacao { get; set; }
    }
}
