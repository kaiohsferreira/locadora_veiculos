using AutoVia.Api.Filters;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Plataforma;
using AutoVia.Helpers;
using FluentValidation;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Controllers
{
    /// <summary>
    /// Situacao do cliente na area da plataforma (parte da mesma classe): bloquear e desbloquear. A politica Operadora vem da classe.
    /// Limite por IP de escrita e por operador; respostas sem cache. Sem regra de negocio aqui.
    /// </summary>
    public partial class PlataformaClienteController
    {
        /// <summary>
        /// AlterarSituacao - Bloqueia (ativo = false) ou desbloqueia (ativo = true) o cliente na plataforma inteira. Nao e exclusao:
        /// nada e apagado, reservas e locacoes existentes seguem, e a sessao do cliente cai em ate 1 minuto em outras instancias.
        /// Cliente inexistente ou desativado responde 404. Nao muda CPF nem e-mail.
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
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
        public async Task<IActionResult> AlterarSituacao(int id, [FromBody] SituacaoClienteVO situacaoVO)
        {
            try
            {
                await _plataformaClienteSituacaoService.AlterarSituacaoClienteAsync(id, situacaoVO);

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
                _logService.Write(ex, ConstantsMessage.ErroAlterarSituacaoPlataformaCliente, GetType().ToString());
                throw;
            }
        }
    }
}
