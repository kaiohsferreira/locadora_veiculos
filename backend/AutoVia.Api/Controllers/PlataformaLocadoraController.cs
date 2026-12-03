using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Communication.ViewObjects.Utils;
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
    /// Endpoints de locadoras da area da plataforma (administrador da empresa operadora): lista, detalhe e desativar ou reativar.
    /// Politica Operadora na classe: sem token 401; outro cargo ou outra locadora 403. Respostas sem cache (no-store) e com
    /// limite por IP (60 por minuto nas leituras, 30 por minuto na escrita). Sem regra de negocio: a logica fica no
    /// IPlataformaLocadoraService e a resposta sai somente em VO. Erros viram ProblemDetails no ErrorHandlingMiddleware.
    /// </summary>
    [ApiController]
    [Route("api/plataforma/locadoras")]
    [Authorize(Policy = ConstantsValues.PoliticaOperadora)]
    public class PlataformaLocadoraController : ControllerBase
    {
        private readonly IPlataformaLocadoraService _plataformaLocadoraService;
        private readonly ILogService _logService;

        public PlataformaLocadoraController(IPlataformaLocadoraService plataformaLocadoraService, ILogService logService)
        {
            _plataformaLocadoraService = plataformaLocadoraService;
            _logService = logService;
        }

        /// <summary>
        /// GetAll - Lista as locadoras da plataforma, paginadas e ordenadas por nome fantasia, com busca (nome, razao social ou digitos
        /// do CNPJ), situacao (TODAS, ATIVAS ou DESATIVADAS; padrao TODAS) e as contagens de veiculos e de funcionarios ativos.
        /// A operadora nunca aparece.
        /// </summary>
        [HttpGet]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaLocadorasLeituraFilter))]
        [ProducesResponseType(typeof(PaginaVO<ReturnPlataformaLocadoraVO>), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetAll([FromQuery] FiltroPlataformaLocadoraVO filtro)
        {
            try
            {
                PaginaVO<ReturnPlataformaLocadoraVO> pagina = await _plataformaLocadoraService.ListarAsync(filtro);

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
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocadoras, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// GetById - Detalhe de uma locadora com os numeros (veiculos, equipe ativa e inativa, clientes aprovados, reservas e locacoes em
        /// andamento) e o contato e o endereco da empresa. Inexistente, desativada por exclusao logica ou operadora responde 404.
        /// </summary>
        [HttpGet("{id:int}")]
        [EnableRateLimiting(ConstantsValues.PoliticaLimiteConsultaPlataforma)]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [TypeFilter(typeof(TetoPlataformaLocadorasLeituraFilter))]
        [ProducesResponseType(typeof(ReturnPlataformaLocadoraDetalheVO), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> GetById(int id)
        {
            try
            {
                ReturnPlataformaLocadoraDetalheVO detalhe = await _plataformaLocadoraService.ObterDetalheAsync(id);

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
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocadora, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// GetOpcoes - Lista leve das locadoras para o filtro das telas de alugueis e vendas: id, nome fantasia, cidade, UF e se esta
        /// desativada, por nome fantasia e id, com teto de 200 (truncado quando ha mais). A operadora nunca aparece. Gasta a cota de
        /// leitura de locadoras, nao a de compras.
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

        /// <summary>
        /// AlterarSituacao - Desativa (ativo = false) ou reativa (ativo = true) a locadora. Nao e exclusao fisica nem cancela reservas
        /// ou locacoes; a equipe perde o acesso em ate 1 minuto em outras instancias. A operadora responde 409. Ja no estado pedido,
        /// responde 204 sem alterar a locadora, mas invalida as sessoes da equipe.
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
        public async Task<IActionResult> AlterarSituacao(int id, [FromBody] SituacaoLocadoraVO situacaoVO)
        {
            try
            {
                await _plataformaLocadoraService.AlterarSituacaoAsync(id, situacaoVO);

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
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaLocadora, GetType().ToString());
                throw;
            }
        }
    }
}
