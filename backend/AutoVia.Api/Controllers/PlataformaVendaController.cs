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
    /// Consulta de vendas de seminovos e de propostas de compra da area da plataforma (administrador da empresa operadora), em lista
    /// e em detalhe. So leitura (GET). Politica Operadora na classe: sem token 401; outro cargo, cliente ou outra locadora 403.
    /// Respostas sem cache (no-store), limite por IP de 60 por minuto e teto da particao compras por operador e da operadora.
    /// Sem regra de negocio: a logica fica no IPlataformaVendaService e a resposta sai somente em VO. Erros viram ProblemDetails
    /// no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route("api/plataforma/vendas")]
    [Authorize(Policy = ConstantsValues.PoliticaOperadora)]
    [PermiteGravacaoDaPlataforma]
    public class PlataformaVendaController : ControllerBase
    {
        private readonly IPlataformaVendaService _plataformaVendaService;
        private readonly ILogService _logService;

        public PlataformaVendaController(IPlataformaVendaService plataformaVendaService, ILogService logService)
        {
            _plataformaVendaService = plataformaVendaService;
            _logService = logService;
        }

        /// <summary>
        /// GetVendas - Lista as vendas de seminovos de todas as locadoras (menos a operadora), 20 por pagina e no maximo 5 paginas, com
        /// filtro opcional de locadora, estagio da documentacao, forma de pagamento, periodo pela data da venda e o periodo aplicado na
        /// resposta. Ordem: data da venda e id, decrescentes. Sem dado de cliente, vendedor, nota fiscal ou pagamento; placa so no detalhe.
        /// </summary>
        [HttpGet]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetVendas([FromQuery] FiltroPlataformaVendaVO filtro)
        {
            try
            {
                ReturnPlataformaPaginaVO<ReturnPlataformaVendaLinhaVO> pagina = await _plataformaVendaService.ListarVendasAsync(filtro);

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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaVendas, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// GetVendaPorId - Detalhe de uma venda, com o veiculo (ano, cor e placa) e a situacao atual do veiculo. Inexistente, desativada
        /// por exclusao logica ou da operadora responde 404 com a mesma mensagem.
        /// </summary>
        [HttpGet("{id:int}")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaVendaDetalheVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetVendaPorId(int id)
        {
            try
            {
                ReturnPlataformaVendaDetalheVO detalhe = await _plataformaVendaService.ObterVendaAsync(id);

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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// GetPropostas - Lista as propostas de compra de todas as locadoras (menos a operadora), 20 por pagina e no maximo 5 paginas, com
        /// filtro opcional de locadora, situacao (as quatro), periodo pela data de criacao da proposta e o periodo aplicado na resposta.
        /// Ordem: data de criacao e id, decrescentes. Sem dado de cliente, vendedor ou pagamento; placa so no detalhe.
        /// </summary>
        [HttpGet("propostas")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetPropostas([FromQuery] FiltroPlataformaPropostaVO filtro)
        {
            try
            {
                ReturnPlataformaPaginaVO<ReturnPlataformaPropostaLinhaVO> pagina = await _plataformaVendaService.ListarPropostasAsync(filtro);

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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaPropostas, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// GetPropostaPorId - Detalhe de uma proposta de compra, com o veiculo (ano, cor e placa), o valor da ultima parcela e a situacao
        /// atual do veiculo. Inexistente, desativada por exclusao logica ou da operadora responde 404 com a mesma mensagem.
        /// </summary>
        [HttpGet("propostas/{id:int}")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaComprasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaPropostaDetalheVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetPropostaPorId(int id)
        {
            try
            {
                ReturnPlataformaPropostaDetalheVO detalhe = await _plataformaVendaService.ObterPropostaAsync(id);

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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaProposta, GetType().ToString());
                throw;
            }
        }
    }
}
