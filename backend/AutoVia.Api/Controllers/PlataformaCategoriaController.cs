using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace AutoVia.Api.Controllers
{
    /// <summary>
    /// Endpoints de categorias da area da plataforma (administrador da empresa operadora): listagem com as desativadas e
    /// desativacao ou reativacao. Politica Operadora na classe: sem token 401; outro cargo ou outra locadora 403.
    /// Sem regra de negocio: a entrada e validada pelo FluentValidation antes da action, a logica fica no ICategoriaService
    /// e a resposta sai somente em VO. Erros viram ProblemDetails no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route("api/plataforma/categorias")]
    [Authorize(Policy = ConstantsValues.PoliticaOperadora)]
    public class PlataformaCategoriaController : ControllerBase
    {
        private readonly ICategoriaService _categoriaService;
        private readonly ILogService _logService;

        public PlataformaCategoriaController(ICategoriaService categoriaService, ILogService logService)
        {
            _categoriaService = categoriaService;
            _logService = logService;
        }

        /// <summary>
        /// GetAll - Lista as categorias da plataforma, paginadas e ordenadas por nome, com a situacao (TODAS, ATIVAS ou DESATIVADAS;
        /// padrao TODAS) e a quantidade de veiculos ativos de todas as locadoras em cada categoria.
        /// </summary>
        [HttpGet]
        [ProducesResponseType(typeof(PaginaVO<ReturnCategoriaPlataformaVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> GetAll([FromQuery] FiltroCategoriaPlataformaVO filtro)
        {
            try
            {
                PaginaVO<ReturnCategoriaPlataformaVO> pagina = await _categoriaService.GetAllPlataformaAsync(filtro);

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
                _logService.Write(ex, ConstantsMessage.ErroListarCategorias, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// AlterarSituacao - Ativa (ativo = true) ou desativa (ativo = false) a categoria. Nao e exclusao fisica: a categoria
        /// continua cadastrada. Desativar com veiculo ativo de qualquer locadora responde 409. Ja no estado pedido, responde 204
        /// sem efeito.
        /// </summary>
        [HttpPatch("{id:int}/situacao")]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        public async Task<IActionResult> AlterarSituacao(int id, [FromBody] SituacaoCategoriaVO situacaoVO)
        {
            try
            {
                await _categoriaService.AlterarSituacaoAsync(id, situacaoVO);

                return NoContent();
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
                _logService.Write(ex, ConstantsMessage.ErroSalvarCategoria, GetType().ToString());
                throw;
            }
        }
    }
}
