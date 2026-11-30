using AutoVia.Communication.ViewObjects.MultasLocacao;
using AutoVia.Communication.ViewObjects.Utils;

namespace AutoVia.Core.ServicesInterface;

public interface IMultasLocacaoService
{
    Task<ReturnConsultaMultasLocacaoVO> ConsultarAsync(int idLocacao, CancellationToken cancellationToken = default);
    Task<PaginaVO<ReturnMultaLocacaoVO>> ListarAsync(int idLocacao, FiltroPaginacaoVO filtro);
}
