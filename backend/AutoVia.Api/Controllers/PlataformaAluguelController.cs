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
    /// Consulta de alugueis da area da plataforma (administrador da empresa operadora): reservas e locacoes de todas as locadoras,
    /// em lista e em detalhe. So leitura (GET). Politica Operadora na classe: sem token 401; outro cargo, cliente ou outra locadora
    /// 403. Respostas sem cache (no-store), limite por IP de 60 por minuto e teto da particao compras por operador e da operadora.
    /// Sem regra de negocio: a logica fica no IPlataformaAluguelService e a resposta sai somente em VO. Erros viram ProblemDetails
    /// no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route("api/plataforma/alugueis")]
    [Authorize(Policy = ConstantsValues.PoliticaOperadora)]
    [PermiteGravacaoDaPlataforma]
    public class PlataformaAluguelController : ControllerBase
    {
        private readonly IPlataformaAluguelService _plataformaAluguelService;
        private readonly ILogService _logService;

        public PlataformaAluguelController(IPlataformaAluguelService plataformaAluguelService, ILogService logService)
        {
            _plataformaAluguelService = plataformaAluguelService;
            _logService = logService;
        }

        /// <summary>
        /// GetReservas - Lista as reservas de todas as locadoras (menos a operadora), 20 por pagina e no maximo 5 paginas, com filtro
        /// opcional de locadora, situacao, periodo pela data da reserva e o periodo aplicado na resposta. Ordem: data da reserva e id,
        /// decrescentes. Sem dado de cliente; placa so no detalhe.
        /// </summary>
        [HttpGet("reservas")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetReservas([FromQuery] FiltroPlataformaReservaVO filtro)
        {
            try
            {
                ReturnPlataformaPaginaVO<ReturnPlataformaReservaLinhaVO> pagina = await _plataformaAluguelService.ListarReservasAsync(filtro);

                return Ok(pagina);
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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaReservas, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// GetReservaPorId - Detalhe de uma reserva, com o veiculo (ano, cor e placa), a locacao originada e a situacao dela. Inexistente,
        /// desativada por exclusao logica ou da operadora responde 404 com a mesma mensagem.
        /// </summary>
        [HttpGet("reservas/{id:int}")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaReservaDetalheVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetReservaPorId(int id)
        {
            try
            {
                ReturnPlataformaReservaDetalheVO detalhe = await _plataformaAluguelService.ObterReservaAsync(id);

                return Ok(detalhe);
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaReserva, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// GetLocacoes - Lista as locacoes de todas as locadoras (menos a operadora), 20 por pagina e no maximo 5 paginas, com filtro
        /// opcional de locadora, situacao (EM_ANDAMENTO inclui as atrasadas; ATRASADA calculada), periodo pela data da retirada e o
        /// periodo aplicado na resposta. Sem dado de cliente, caucao ou pagamento; placa so no detalhe.
        /// </summary>
        [HttpGet("locacoes")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetLocacoes([FromQuery] FiltroPlataformaLocacaoVO filtro)
        {
            try
            {
                ReturnPlataformaPaginaVO<ReturnPlataformaLocacaoLinhaVO> pagina = await _plataformaAluguelService.ListarLocacoesAsync(filtro);

                return Ok(pagina);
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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// GetLocacaoPorId - Detalhe de uma locacao, com o veiculo (ano, cor e placa), a quilometragem de saida e de chegada e a situacao
        /// calculada. Inexistente, desativada por exclusao logica ou da operadora responde 404 com a mesma mensagem.
        /// </summary>
        [HttpGet("locacoes/{id:int}")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaLocacaoDetalheVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetLocacaoPorId(int id)
        {
            try
            {
                ReturnPlataformaLocacaoDetalheVO detalhe = await _plataformaAluguelService.ObterLocacaoAsync(id);

                return Ok(detalhe);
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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocacao, GetType().ToString());
                throw;
            }
        }
    }
}
