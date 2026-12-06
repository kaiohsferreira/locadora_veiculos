using AutoVia.Api.Filters;
using AutoVia.Communication.ViewObjects.Avarias;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace AutoVia.Api.Controllers
{
    [ApiController]
    [Route("api/vistorias/{idVistoria:int}/avarias/paginadas")]
    [Authorize(Policy = ConstantsValues.PoliticaFuncionario)]
    public sealed class AvariaPaginacaoController : ControllerBase
    {
        private readonly IAvariaPaginacaoService _avariaService;
        private readonly ILogService _logService;

        public AvariaPaginacaoController(IAvariaPaginacaoService avariaService, ILogService logService)
        {
            _avariaService = avariaService;
            _logService = logService;
        }

        /// <summary>Lista as avarias ativas em ordem de identificador e consulta somente as fotos da pagina.</summary>
        [HttpGet]
        [ConsultaDaPlataforma]
        [ProducesResponseType(typeof(PaginaVO<ReturnAvariaVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
        public async Task<IActionResult> Listar(int idVistoria, [FromQuery] FiltroPaginacaoVO filtro)
        {
            try
            {
                PaginaVO<ReturnAvariaVO> pagina = await _avariaService.ListarAsync(idVistoria, filtro, HttpContext.RequestAborted);
                return Ok(pagina);
            }
            catch (Exception ex)
            {
                _logService.Write(new Exception(ex.GetType().Name), ConstantsMessage.ErroConsultarAvaria, GetType().ToString());
                throw;
            }
        }
    }
}