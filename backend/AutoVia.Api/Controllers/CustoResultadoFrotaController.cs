using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.CustoResultadoFrota;
using AutoVia.Communication.ViewObjects.PainelFinanceiro;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Controllers
{
    /// <summary>
    /// Custo de manutencao e resultado da frota (tela 10, lote 4 de 30/11/2026, RF-40). Politica GestorFrota (cargo GESTOR_FROTA ou
    /// ADMINISTRADOR; demais cargos e cliente recebem 403). Sem regra de negocio aqui: o FluentValidation roda antes da action, o
    /// servico calcula e o controller devolve o VO. Erros viram ProblemDetails no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route("api/painel/custo-resultado-frota")]
    [Authorize(Policy = ConstantsValues.PoliticaGestorFrota)]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public class CustoResultadoFrotaController : ControllerBase
    {
        private readonly ICustoResultadoFrotaService _custoResultadoFrotaService;
        private readonly ILogService _logService;

        public CustoResultadoFrotaController(ICustoResultadoFrotaService custoResultadoFrotaService, ILogService logService)
        {
            _custoResultadoFrotaService = custoResultadoFrotaService;
            _logService = logService;
        }

        /// <summary>
        /// GetCustoResultado - Custo de manutencao e resultado da frota da locadora do funcionario no periodo de/ate (AAAA-MM-DD).
        /// Sem datas, vale do dia 1 do mes ate hoje; so uma data, ou invertidas, ou acima de 366 dias, e 400. Faturamento e os
        /// campos derivados vem nulos para quem nao ve valores.
        /// </summary>
        [HttpGet]
        [ConsultaDaPlataforma]
        [ProducesResponseType(typeof(ReturnCustoResultadoFrotaVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetCustoResultado([FromQuery] FiltroPainelFinanceiroVO filtro)
        {
            try
            {
                ReturnCustoResultadoFrotaVO resultado = await _custoResultadoFrotaService.ObterCustoResultadoAsync(filtro);

                return Ok(resultado);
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarCustoResultadoFrota, GetType().ToString());
                throw;
            }
        }
    }
}
