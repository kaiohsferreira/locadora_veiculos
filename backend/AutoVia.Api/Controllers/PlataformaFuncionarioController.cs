using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Equipe;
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
    /// Funcionarios das locadoras na area da plataforma (administrador da operadora): busca por POST (o termo vai no corpo) e
    /// desativar ou reativar o acesso. Politica Operadora na classe: sem token 401; outro cargo ou outra locadora 403. Respostas sem
    /// cache (no-store), limite por IP (60 por minuto na busca, 30 por minuto na escrita) e limite por operador nas duas. Sem regra
    /// de negocio: a logica fica no IPlataformaUsuarioService.
    /// </summary>
    [ApiController]
    [Route("api/plataforma/funcionarios")]
    [Authorize(Policy = ConstantsValues.PoliticaOperadora)]
    [PermiteGravacaoDaPlataforma]
    public class PlataformaFuncionarioController : ControllerBase
    {
        private readonly IPlataformaUsuarioService _plataformaUsuarioService;
        private readonly ILogService _logService;

        public PlataformaFuncionarioController(IPlataformaUsuarioService plataformaUsuarioService, ILogService logService)
        {
            _plataformaUsuarioService = plataformaUsuarioService;
            _logService = logService;
        }

        /// <summary>
        /// Busca - Lista os funcionarios das locadoras (sem a operadora) pelo termo (nome com 3 letras ou mais, CPF completo ou e-mail
        /// completo) e pelos filtros de locadora, cargo e situacao. Sem termo, a lista e aberta. Pagina de 1 a 5, tamanho de 1 a 20.
        /// O CPF sai mascarado e o e-mail so completo na busca pelo e-mail completo.
        /// </summary>
        [HttpPost("busca")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaPessoasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnBuscaPlataformaFuncionarioVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> Buscar([FromBody] BuscaPlataformaFuncionarioVO busca)
        {
            try
            {
                ReturnBuscaPlataformaFuncionarioVO retorno = await _plataformaUsuarioService.BuscarFuncionariosAsync(busca);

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
                _logService.Write(ex, ConstantsMessage.ErroBuscarPlataformaFuncionarios, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// AlterarSituacao - Desativa (ativo = false) ou reativa (ativo = true) o acesso do funcionario de uma locadora. Nao e exclusao:
        /// nada e apagado e a pessoa perde o acesso em ate 1 minuto em outras instancias. Operadora, funcionario inexistente e locadora
        /// desativada por exclusao logica respondem 404. O proprio acesso e o ultimo administrador ativo respondem 409.
        /// </summary>
        [HttpPatch("{id:int}/situacao")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteEscritaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaEscritaFilter))]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> AlterarSituacao(int id, [FromBody] SituacaoFuncionarioVO situacaoVO)
        {
            try
            {
                await _plataformaUsuarioService.AlterarSituacaoFuncionarioAsync(id, situacaoVO);

                return NoContent();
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
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaFuncionario, GetType().ToString());
                throw;
            }
        }
    }
}
