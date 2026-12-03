using AutoVia.Communication.ViewObjects.Plataforma;
using System.Threading.Tasks;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>
    /// Consulta de alugueis (reservas e locacoes) de todas as locadoras, para o administrador da empresa operadora. So leitura.
    /// </summary>
    public interface IPlataformaAluguelService
    {
        /// <summary>Lista paginada de reservas, com o periodo aplicado e o aviso de corte.</summary>
        Task<ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO>> ListarReservasAsync(FiltroPlataformaReservaVO filtro);

        /// <summary>Detalhe de uma reserva (inexistente, desativada ou da operadora: 404 com a mesma mensagem).</summary>
        Task<ReturnPlataformaReservaDetalheVO> ObterReservaAsync(int idReserva);

        /// <summary>Lista paginada de locacoes, com o periodo aplicado e o aviso de corte.</summary>
        Task<ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO>> ListarLocacoesAsync(FiltroPlataformaLocacaoVO filtro);

        /// <summary>Detalhe de uma locacao (inexistente, desativada ou da operadora: 404 com a mesma mensagem).</summary>
        Task<ReturnPlataformaLocacaoDetalheVO> ObterLocacaoAsync(int idLocacao);
    }
}
