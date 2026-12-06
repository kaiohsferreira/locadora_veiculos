using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Controllers
{
    /// <summary>
    /// Lista de opcoes de locadoras da area da plataforma (filtro das telas de alugueis, vendas e das telas padrao). Mesma URL que
    /// estava em PlataformaLocadoraController. Politica EquipePlataforma na classe: qualquer cargo da equipe AutoVia passa; sem
    /// token 401; locadora, cliente ou funcionario de tipo LOCADORA 403. Sem cache (no-store), com limite por IP e com a cota de
    /// leitura de locadoras por operador. A operadora e a locadora excluida nunca aparecem. Sem regra de negocio: o servico
    /// (PlataformaLocadoraService.ListarOpcoesAsync) monta a lista e a resposta sai somente em VO.
    /// </summary>
    [ApiController]
    [Route("api/plataforma/locadoras")]
    [Authorize(Policy = ConstantsValues.PoliticaEquipePlataforma)]
    [PermiteGravacaoDaPlataforma]
    public class PlataformaLocadoraOpcoesController : ControllerBase
    {
        private readonly IPlataformaLocadoraService _plataformaLocadoraService;
        private readonly ILogService _logService;

        public PlataformaLocadoraOpcoesController(IPlataformaLocadoraService plataformaLocadoraService, ILogService logService)
        {
            _plataformaLocadoraService = plataformaLocadoraService;
            _logService = logService;
        }

        /// <summary>
        /// GetOpcoes - Lista leve das locadoras para o filtro das telas: id, nome fantasia, cidade, UF e se esta desativada, por nome
        /// fantasia e id, com teto de 200 (truncado quando ha mais). A operadora nunca aparece. Gasta a cota de leitura de locadoras,
        /// nao a de compras.
        /// </summary>
        [HttpGet("opcoes")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaLocadorasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaLocadoraOpcoesVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetOpcoes()
        {
            try
            {
                ReturnPlataformaLocadoraOpcoesVO opcoes = await _plataformaLocadoraService.ListarOpcoesAsync();

                return Ok(opcoes);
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
                _logService.Write(ex, ConstantsMessage.ErroListarOpcoesPlataformaLocadoras, GetType().ToString());
                throw;
            }
        }
    }
}
