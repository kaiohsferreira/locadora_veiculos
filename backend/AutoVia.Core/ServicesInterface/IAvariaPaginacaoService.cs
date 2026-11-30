using AutoVia.Communication.ViewObjects.Avarias;
using AutoVia.Communication.ViewObjects.Utils;

namespace AutoVia.Core.ServicesInterface
{
    /// <summary>Consulta paginada de avarias e das fotos da pagina solicitada.</summary>
    public interface IAvariaPaginacaoService
    {
        Task<PaginaVO<ReturnAvariaVO>> ListarAsync(int idVistoria, FiltroPaginacaoVO filtro, CancellationToken cancellationToken = default);
    }
}