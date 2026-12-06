using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Controllers
{
    /// <summary>
    /// Clientes na area da plataforma (administrador da operadora): so busca por POST, com termo obrigatorio (nome com 3 letras ou
    /// mais, CPF completo ou e-mail completo) e no maximo 20 resultados. Politica Operadora na classe; no-store; limite por IP e por
    /// operador. A classe e parcial: as acoes de situacao do cliente entram em arquivo proprio. Sem regra de negocio aqui.
    /// </summary>
    [ApiController]
    [Route("api/plataforma/clientes")]
    [Authorize(Policy = ConstantsValues.PoliticaOperadora)]
    [PermiteGravacaoDaPlataforma]
    public partial class PlataformaClienteController : ControllerBase
    {
        private readonly IPlataformaUsuarioService _plataformaUsuarioService;
        private readonly IPlataformaClienteSituacaoService _plataformaClienteSituacaoService;
        private readonly ILogService _logService;

        public PlataformaClienteController(
            IPlataformaUsuarioService plataformaUsuarioService,
            IPlataformaClienteSituacaoService plataformaClienteSituacaoService,
            ILogService logService)
        {
            _plataformaUsuarioService = plataformaUsuarioService;
            _plataformaClienteSituacaoService = plataformaClienteSituacaoService;
            _logService = logService;
        }

        /// <summary>
        /// Busca - Lista os clientes pelo CPF completo ou pelo e-mail completo: so esses; nome responde 400. No maximo 20, com as
        /// quantidades de vinculos por situacao. Termo ausente ou invalido responde 400 sem repetir o termo.
        /// </summary>
        [HttpPost("busca")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaBuscaClientesFilter))]
        [ProducesResponseType(typeof(ReturnBuscaPlataformaClienteVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> Buscar([FromBody] BuscaPlataformaClienteVO busca)
        {
            try
            {
                ReturnBuscaPlataformaClienteVO retorno = await _plataformaUsuarioService.BuscarClientesAsync(busca);

                return Ok(retorno);
            }
            catch (ValidationException)
            {
                throw;
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaClientes, GetType().ToString());
                throw;
            }
        }
    }
}
