using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.MultasLocacao;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Globalization;
using System.Security.Claims;
using System.Text.Json;

namespace AutoVia.Api.Controllers;

[ApiController]
[Route("api/locacoes/{idLocacao:int}/multas")]
[Authorize(Policy = ConstantsValues.PoliticaFuncionario)]
[Authorize(Policy = ConstantsValues.PoliticaApuradorCobrancasExtras)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class MultasLocacaoController : ControllerBase
{
    private readonly IMultasLocacaoService _service;
    private readonly ILogService _logService;
    public MultasLocacaoController(IMultasLocacaoService service, ILogService logService)
    { _service = service; _logService = logService; }

    /// <summary>Consulta as infracoes no periodo fixo da locacao e registra somente multas novas; nao realiza pagamento.</summary>
    [HttpPost("consulta")]
    [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaMultas)]
    [ProducesResponseType(typeof(ReturnConsultaMultasLocacaoVO), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> Consultar(int idLocacao, [FromBody] JsonElement corpo, CancellationToken cancellationToken)
    {
        try
        {
            Claim? claim = User.FindFirst(ClaimTypes.NameIdentifier);
            if (claim == null || !int.TryParse(claim.Value, NumberStyles.None, CultureInfo.InvariantCulture, out int idFuncionario) || idFuncionario <= 0)
                throw new UnauthorizedException(ConstantsMessage.ErroNaoAutenticado);
            if (corpo.ValueKind != JsonValueKind.Object || corpo.EnumerateObject().Any())
                throw new ValidationException(ConstantsMessage.ErroMultasLocacaoCorpo);
            ReturnConsultaMultasLocacaoVO resultado = await _service.ConsultarAsync(idLocacao, cancellationToken);
            return Ok(resultado);
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (UnauthorizedException) { throw; }
        catch (ValidationException) { throw; }
        catch (IntegrationException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }

    /// <summary>Lista o historico paginado de multas da locadora, inclusive de locacoes encerradas; nao consulta provedor.</summary>
    [HttpGet]
    [ConsultaDaPlataforma]
    [ProducesResponseType(typeof(PaginaVO<ReturnMultaLocacaoVO>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> Listar(int idLocacao, [FromQuery] FiltroPaginacaoVO filtro)
    {
        try
        {
            Claim? claim = User.FindFirst(ClaimTypes.NameIdentifier);
            if (claim == null || !int.TryParse(claim.Value, NumberStyles.None, CultureInfo.InvariantCulture, out int idFuncionario) || idFuncionario <= 0)
                throw new UnauthorizedException(ConstantsMessage.ErroNaoAutenticado);
            PaginaVO<ReturnMultaLocacaoVO> resultado = await _service.ListarAsync(idLocacao, filtro);
            return Ok(resultado);
        }
        catch (BusinessException) { throw; }
        catch (NotFoundException) { throw; }
        catch (UnauthorizedException) { throw; }
        catch (ValidationException) { throw; }
        catch (Exception ex) { _logService.Write(ex, ConstantsMessage.ErroMultasLocacao, GetType().ToString()); throw; }
    }
}
