using AutoVia.Communication.ViewObjects.Plataforma;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Consulta de vendas de seminovos e de propostas de compra de todas as locadoras, para o administrador da empresa operadora.
    /// So leitura.
    /// </summary>
    public interface IPlataformaVendaService
    {
        /// <summary>Lista paginada de vendas, com o periodo aplicado e o aviso de corte.</summary>
        Task<ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO>> ListarVendasAsync(FiltroPlataformaVendaVO filtro);

        /// <summary>Detalhe de uma venda (inexistente, desativada ou da operadora: 404 com a mesma mensagem).</summary>
        Task<ReturnPlataformaVendaDetalheVO> ObterVendaAsync(int idVenda);

        /// <summary>Lista paginada de propostas de compra, com o periodo aplicado e o aviso de corte.</summary>
        Task<ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO>> ListarPropostasAsync(FiltroPlataformaPropostaVO filtro);

        /// <summary>Detalhe de uma proposta (inexistente, desativada ou da operadora: 404 com a mesma mensagem).</summary>
        Task<ReturnPlataformaPropostaDetalheVO> ObterPropostaAsync(int idProposta);
    }
}
