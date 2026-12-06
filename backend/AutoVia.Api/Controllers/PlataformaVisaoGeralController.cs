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
    /// Visao geral da area da plataforma (administrador da empresa operadora): so quantidades, so leitura (GET). Politica Operadora
    /// na classe: sem token 401; outro cargo, cliente ou outra locadora 403. Respostas sem cache (no-store), limite por IP de 60 por
    /// minuto e teto da particao compras por operador e da operadora (uma chamada por abertura da tela). Sem regra de negocio: a
    /// logica fica no IPlataformaVisaoGeralService e a resposta sai somente em VO. Erros viram ProblemDetails no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route("api/plataforma/visao-geral")]
    [Authorize(Policy = ConstantsValues.PoliticaOperadora)]
    [PermiteGravacaoDaPlataforma]
    public class PlataformaVisaoGeralController : ControllerBase
    {
        private readonly IPlataformaVisaoGeralService _plataformaVisaoGeralService;
        private readonly ILogService _logService;

        public PlataformaVisaoGeralController(IPlataformaVisaoGeralService plataformaVisaoGeralService, ILogService logService)
        {
            _plataformaVisaoGeralService = plataformaVisaoGeralService;
            _logService = logService;
        }

        /// <summary>
        /// Consultar - Visao geral da plataforma com quantidades: bloco agora (locadoras, veiculos por situacao, reservas em andamento,
        /// locacoes em andamento e atrasadas, propostas aguardando) e bloco do periodo (reservas, locacoes, vendas e propostas). Sem
        /// datas, os ultimos 30 dias; a resposta traz o periodo aplicado. Cada numero e igual ao total da lista que ele abre.
        /// </summary>
        [HttpGet]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaVisaoGeralVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> Consultar([FromQuery] FiltroPlataformaVisaoGeralVO filtro)
        {
            try
            {
                ReturnPlataformaVisaoGeralVO visao = await _plataformaVisaoGeralService.ConsultarAsync(filtro);

                return Ok(visao);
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaVisaoGeral, GetType().ToString());
                throw;
            }
        }
    }
}
