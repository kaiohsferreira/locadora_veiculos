using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Communication.ViewObjects.Vendas;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Venda de seminovo na locadora do contexto: efetivação a partir da proposta enviada (P6-BE-03, RF-28), estágio da
    /// documentação de transferência e listagem de negociações (P6-BE-04, RF-29).
    /// </summary>
    public interface IVendaService
    {
        /// <summary>Efetiva a venda; 404 para proposta inexistente, 409 com o motivo da recusa (RP-11, já vendido...).</summary>
        Task<ReturnVendaVO> EfetivarAsync(VendaVO vendaVO);

        /// <summary>Venda pelo id; NotFoundException se não existir.</summary>
        Task<ReturnVendaVO> GetByIdAsync(int idVenda);

        /// <summary>Avança o estágio da documentação um passo (409 fora do caminho).</summary>
        Task<ReturnVendaVO> AlterarDocumentacaoAsync(int idVenda, DocumentacaoVendaVO documentacaoVO);

        Task<PaginaVO<ReturnNegociacaoVO>> GetNegociacoesAsync(FiltroNegociacaoVO filtro);

        Task<ReturnResumoNegociacoesVO> GetResumoAsync();
    }
}
