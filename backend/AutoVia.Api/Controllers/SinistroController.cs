using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace AutoVia.Api.Controllers
{
    /// <summary>
    /// Endpoints de sinistro: abertura com apólice vigente na data (P9-BE-02, RF-42) e acompanhamento com a linha do tempo
    /// (P9-BE-03, RF-43). Restrito a funcionários pela política Funcionario, aplicada na classe, e a ADMINISTRATIVO, GESTOR_FROTA
    /// ou ADMINISTRADOR pela política AcessoSeguros (Z7, 30/11/2026), aplicada em cada ação; a locadora vem do contexto.
    /// Sem regra de negócio: a entrada é validada pelo FluentValidation (antes da action), a lógica fica no
    /// ISinistroService e a resposta sai só em VO. Erros viram ProblemDetails no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route("api/sinistros")]
    [Authorize(Policy = ConstantsValues.PoliticaFuncionario)]
    public class SinistroController : ControllerBase
    {
        private readonly ISinistroService _sinistroService;
        private readonly ILogService _logService;

        public SinistroController(ISinistroService sinistroService, ILogService logService)
        {
            _sinistroService = sinistroService;
            _logService = logService;
        }

        /// <summary>GetAll - Lista os sinistros da locadora, do mais recente ao mais antigo, com filtro opcional por veículo e status.</summary>
        [HttpGet]
        [Authorize(Policy = ConstantsValues.PoliticaAcessoSeguros)]
        [ConsultaDaPlataforma]
        [ProducesResponseType(typeof(PaginaVO<ReturnSinistroVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetAll([FromQuery] FiltroSinistroVO filtro)
        {
            try
            {
                PaginaVO<ReturnSinistroVO> pagina = await _sinistroService.GetAllAsync(filtro);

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
                _logService.Write(ex, ConstantsMessage.ErroListarSinistros, GetType().ToString());
                throw;
            }
        }

        /// <summary>GetById - Consulta um sinistro da locadora pelo id (404 se não existir).</summary>
        [HttpGet("{id:int}")]
        [Authorize(Policy = ConstantsValues.PoliticaAcessoSeguros)]
        [ConsultaDaPlataforma]
        [ProducesResponseType(typeof(ReturnSinistroVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetById(int id)
        {
            try
            {
                ReturnSinistroVO sinistro = await _sinistroService.GetByIdAsync(id);

                return Ok(sinistro);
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
                _logService.Write(ex, ConstantsMessage.ErroBuscarSinistro, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Insert - Abre um sinistro. Apólice fora da vigência na data, de outro veículo, ou locação fora do período devolvem
        /// 409. Devolve 201 com o header Location; com apólice, o corpo traz o protocolo da seguradora (ou o aviso, se ela não
        /// respondeu).
        /// </summary>
        [HttpPost]
        [Authorize(Policy = ConstantsValues.PoliticaAcessoSeguros)]
        [ProducesResponseType(typeof(ReturnSinistroVO), StatusCodes.Status201Created)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> Insert([FromBody] SinistroVO sinistroVO)
        {
            try
            {
                ReturnSinistroVO criado = await _sinistroService.InsertAsync(sinistroVO);

                return CreatedAtAction(nameof(GetById), new { id = criado.IdSinistro }, criado);
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (ValidationException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAbrirSinistro, GetType().ToString());
                throw;
            }
        }

        /// <summary>AlterarStatus - Muda o status pelos caminhos permitidos (409 fora deles) e registra a mudança na linha do tempo.</summary>
        [HttpPatch("{id:int}/status")]
        [Authorize(Policy = ConstantsValues.PoliticaAcessoSeguros)]
        [ProducesResponseType(typeof(ReturnSinistroVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> AlterarStatus(int id, [FromBody] AlteracaoStatusSinistroVO alteracaoVO)
        {
            try
            {
                ReturnSinistroVO sinistro = await _sinistroService.AlterarStatusAsync(id, alteracaoVO);

                return Ok(sinistro);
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
                _logService.Write(ex, ConstantsMessage.ErroAlterarStatusSinistro, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Sincronizar - Atualiza o sinistro com a seguradora: pede o protocolo que faltou ou grava as mudanças novas
        /// informadas por ela. Sem apólice, 409; seguradora fora do ar, 502.
        /// </summary>
        [HttpPost("{id:int}/sincronizacao")]
        [Authorize(Policy = ConstantsValues.PoliticaAcessoSeguros)]
        [ProducesResponseType(typeof(ReturnSinistroVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> Sincronizar(int id)
        {
            try
            {
                ReturnSinistroVO sinistro = await _sinistroService.SincronizarAsync(id);

                return Ok(sinistro);
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (IntegrationException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroSincronizarSinistro, GetType().ToString());
                throw;
            }
        }

        /// <summary>GetHistorico - Linha do tempo do sinistro: cada mudança com o status anterior e o novo, o autor e a data.</summary>
        [HttpGet("{id:int}/historico")]
        [Authorize(Policy = ConstantsValues.PoliticaAcessoSeguros)]
        [ConsultaDaPlataforma]
        [ProducesResponseType(typeof(List<ReturnSinistroHistoricoVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetHistorico(int id)
        {
            try
            {
                List<ReturnSinistroHistoricoVO> historico = await _sinistroService.GetHistoricoAsync(id);

                return Ok(historico);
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
                _logService.Write(ex, ConstantsMessage.ErroListarHistoricoSinistro, GetType().ToString());
                throw;
            }
        }
    }
}
