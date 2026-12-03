using AutoVia.Communication.Enums;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Filtro da lista de vendas de seminovos da plataforma: locadora, estagio da documentacao (nome do enum; ausente = todos),
    /// forma de pagamento (nome do enum; ausente = todas), periodo pela data da venda e a janela da pagina. Sem campo de cliente,
    /// de placa ou de valor. Validado por FiltroPlataformaVendaVOValidator.
    /// </summary>
    public class FiltroPlataformaVendaVO : FiltroPlataformaComprasVO
    {
        /// <summary>Estagio da documentacao (opcional). Nulo = todos.</summary>
        public StatusDocumentacaoVenda? Estagio { get; set; }

        /// <summary>Forma de pagamento (opcional). Nula = todas.</summary>
        public FormaPagamentoVenda? Forma { get; set; }
    }
}
