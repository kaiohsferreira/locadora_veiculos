using AutoVia.Api.Filters;
using AutoVia.Api.Requests.CategoriaFoto;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.IO;
using System.Threading.Tasks;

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
    [PermiteGravacaoDaPlataforma]
    public class PlataformaCategoriaController : ControllerBase
    {
        private readonly ICategoriaService _categoriaService;
        private readonly ICategoriaFotoService _categoriaFotoService;
        private readonly ILogService _logService;

        public PlataformaCategoriaController(ICategoriaService categoriaService, ICategoriaFotoService categoriaFotoService, ILogService logService)
        {
            _categoriaService = categoriaService;
            _categoriaFotoService = categoriaFotoService;
            _logService = logService;
        }

        /// <summary>
        /// GetAll - Lista as categorias da plataforma, paginadas e ordenadas por nome, com a situacao (TODAS, ATIVAS ou DESATIVADAS;
        /// padrao TODAS) e a quantidade de veiculos ativos de todas as locadoras em cada categoria.
        /// </summary>
        [HttpGet]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [TypeFilter(typeof(TetoPlataformaLeituraCategoriasFilter))]
        [ProducesResponseType(typeof(PaginaVO<ReturnCategoriaPlataformaVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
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
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteEscritaPlataforma)]
        [TypeFilter(typeof(TetoPlataformaEscritaFilter))]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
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

        /// <summary>
        /// EnviarFoto - Envia ou troca a foto da categoria (uma por categoria): JPG ou PNG ate 10 MB, recodificada no servidor (lado maior 960 px).
        /// Devolve a categoria com a foto assinada. So o administrador da operadora (politica na classe); categoria inexistente ou desativada responde 404.
        /// </summary>
        [HttpPut("{id:int}/foto")]
        [Consumes(ConstantsValues.TipoMultipartFormData)]
        [RequestSizeLimit(ConstantsValues.TamanhoMaximoCorpoFotoCategoria)]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteEnvioFotoCategoria)]
        [TypeFilter(typeof(TetoPlataformaEscritaFilter))]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [ProducesResponseType(typeof(ReturnCategoriaVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
        public async Task<IActionResult> EnviarFoto(int id, [FromForm] EnviarFotoCategoriaRequest request)
        {
            try
            {
                (byte[]? conteudo, string? contentType) = await LerFotoAsync(request.Foto, HttpContext.RequestAborted);
                ReturnCategoriaVO categoria = await _categoriaFotoService.EnviarAsync(id, conteudo, contentType, HttpContext.RequestAborted);

                return Ok(categoria);
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (UnauthorizedException)
            {
                throw;
            }
            catch (FluentValidation.ValidationException)
            {
                throw;
            }
            catch (LimiteExcedidoException)
            {
                throw;
            }
            catch (System.Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEnviarFotoCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// RemoverFoto - Remove a foto da categoria: apaga o arquivo no armazenamento e zera a chave. Categoria sem foto responde 204 sem efeito.
        /// Falha do armazenamento responde 502 e nada muda. So o administrador da operadora (politica na classe).
        /// </summary>
        [HttpDelete("{id:int}/foto")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteEnvioFotoCategoria)]
        [TypeFilter(typeof(TetoPlataformaEscritaFilter))]
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status502BadGateway)]
        public async Task<IActionResult> RemoverFoto(int id)
        {
            try
            {
                await _categoriaFotoService.RemoverAsync(id, HttpContext.RequestAborted);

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
            catch (UnauthorizedException)
            {
                throw;
            }
            catch (System.Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroRemoverFotoCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Le o arquivo do formulario para um vetor do tamanho exato, direto do fluxo (uma copia so). Sem arquivo devolve nulos:
        /// o validador ja recusou antes da action.
        /// </summary>
        private static async Task<(byte[]? Conteudo, string? ContentType)> LerFotoAsync(IFormFile? foto, System.Threading.CancellationToken cancellationToken)
        {
            if (foto == null)
            {
                return (null, null);
            }

            byte[] conteudo = new byte[foto.Length];
            using Stream fluxo = foto.OpenReadStream();
            await fluxo.ReadExactlyAsync(conteudo, 0, conteudo.Length, cancellationToken);

            return (conteudo, foto.ContentType);
        }
    }
}
