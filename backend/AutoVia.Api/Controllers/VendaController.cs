using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Communication.ViewObjects.Vendas;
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
    /// Endpoints da venda de seminovo: efetivação a partir da proposta (P6-BE-03, RF-28), estágio da documentação de
    /// transferência e listagem de negociações (P6-BE-04, RF-29). A classe exige a política Funcionario; cada ação exige
    /// a política do cargo (M1, 30/11/2026): operar (efetivar e mudar o estágio) para VENDEDOR e ADMINISTRADOR; ler
    /// (lista, resumo e detalhe) para VENDEDOR, ADMINISTRADOR e FINANCEIRO. A locadora e o vendedor vêm do contexto. Sem regra
    /// de negócio: a entrada é validada pelo FluentValidation, a lógica fica no IVendaService e a resposta sai só em VO. Erros
    /// viram ProblemDetails no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route("api/vendas")]
    [Authorize(Policy = ConstantsValues.PoliticaFuncionario)]
    public class VendaController : ControllerBase
    {
        private readonly IVendaService _vendaService;
        private readonly ILogService _logService;

        public VendaController(IVendaService vendaService, ILogService logService)
        {
            _vendaService = vendaService;
            _logService = logService;
        }

        /// <summary>GetNegociacoes - Propostas enviadas e vendas da locadora, da mais recente para a mais antiga, com filtro de etapa. Restrito a VENDEDOR, ADMINISTRADOR e FINANCEIRO.</summary>
        [HttpGet("negociacoes")]
        [Authorize(Policy = ConstantsValues.PoliticaLeituraVendas)]
        [ConsultaDaPlataforma]
        [ProducesResponseType(typeof(PaginaVO<ReturnNegociacaoVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> GetNegociacoes([FromQuery] FiltroNegociacaoVO filtro)
        {
            try
            {
                PaginaVO<ReturnNegociacaoVO> pagina = await _vendaService.GetNegociacoesAsync(filtro);

                return Ok(pagina);
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>GetResumo - Totais dos cartões: propostas em aberto (com o valor), em transferência, vendas no mês e veículos à venda (veiculosAVenda). Restrito a VENDEDOR, ADMINISTRADOR e FINANCEIRO.</summary>
        [HttpGet("negociacoes/resumo")]
        [Authorize(Policy = ConstantsValues.PoliticaLeituraVendas)]
        [ConsultaDaPlataforma]
        [ProducesResponseType(typeof(ReturnResumoNegociacoesVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> GetResumo([FromQuery] int? idLocadora)
        {
            try
            {
                ReturnResumoNegociacoesVO resumo = await _vendaService.GetResumoAsync();

                return Ok(resumo);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarNegociacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>GetById - Consulta uma venda da locadora pelo id (404 se não existir). Restrito a VENDEDOR, ADMINISTRADOR e FINANCEIRO.</summary>
        [HttpGet("{id:int}")]
        [Authorize(Policy = ConstantsValues.PoliticaLeituraVendas)]
        [ConsultaDaPlataforma]
        [ProducesResponseType(typeof(ReturnVendaVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetById(int id)
        {
            try
            {
                ReturnVendaVO venda = await _vendaService.GetByIdAsync(id);

                return Ok(venda);
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroBuscarVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Efetivar - Efetiva a venda a partir de uma proposta enviada. Veículo locado (RP-11), já vendido, fora de DISPONIVEL,
        /// proposta que não está enviada ou nota fiscal repetida devolvem 409. Devolve 201 com Location. Restrito a VENDEDOR e ADMINISTRADOR.
        /// Acima do limite de escritas por minuto e por IP, devolve 429 (Z5, 30/11/2026).
        /// </summary>
        [HttpPost]
        [Authorize(Policy = ConstantsValues.PoliticaOperadorVendas)]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteEscritaVendas)]
        [ProducesResponseType(typeof(ReturnVendaVO), StatusCodes.Status201Created)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> Efetivar([FromBody] VendaVO vendaVO)
        {
            try
            {
                ReturnVendaVO venda = await _vendaService.EfetivarAsync(vendaVO);

                return CreatedAtAction(nameof(GetById), new { id = venda.IdVenda }, venda);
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
                _logService.Write(ex, ConstantsMessage.ErroEfetivarVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>AlterarDocumentacao - Avança o estágio da documentação um passo (PENDENTE → EM_TRANSFERENCIA → CONCLUIDA); fora disso, 409. Restrito a VENDEDOR e ADMINISTRADOR.</summary>
        [HttpPatch("{id:int}/documentacao")]
        [Authorize(Policy = ConstantsValues.PoliticaOperadorVendas)]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteEscritaVendas)]
        [ProducesResponseType(typeof(ReturnVendaVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> AlterarDocumentacao(int id, [FromBody] DocumentacaoVendaVO documentacaoVO)
        {
            try
            {
                ReturnVendaVO venda = await _vendaService.AlterarDocumentacaoAsync(id, documentacaoVO);

                return Ok(venda);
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
                _logService.Write(ex, ConstantsMessage.ErroAlterarDocumentacaoVenda, GetType().ToString());
                throw;
            }
        }
    }
}
