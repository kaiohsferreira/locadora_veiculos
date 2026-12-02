using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Http;
using Microsoft.Net.Http.Headers;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Middleware
{
    /// <summary>
    /// Aplica Cache-Control: no-store a toda resposta de /api/plataforma/**, inclusive as de erro (400, 401, 403, 404, 405, 409 e 429),
    /// no molde de CartaoRetiradaSemCacheMiddleware. Roda antes do tratamento de erro, para que as recusas gerados depois tambem saiam
    /// sem cache.
    /// </summary>
    public sealed class PlataformaSemCacheMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogService _logService;

        public PlataformaSemCacheMiddleware(RequestDelegate next, ILogService logService)
        {
            _next = next;
            _logService = logService;
        }

        /// <summary>Marca a resposta da area da plataforma como sem armazenamento e segue o pipeline.</summary>
        public async Task InvokeAsync(HttpContext context)
        {
            if (context.Request.Path.StartsWithSegments(ConstantsValues.PrefixoRotaPlataforma, StringComparison.OrdinalIgnoreCase))
            {
                try
                {
                    context.Response.OnStarting(() =>
                    {
                        context.Response.Headers[HeaderNames.CacheControl] = ConstantsValues.CacheControlSemArmazenamento;
                        return Task.CompletedTask;
                    });
                }
                catch (Exception ex)
                {
                    _logService.Write(ex, ConstantsMessage.ErroPlataformaSemCache, GetType().ToString());
                    throw;
                }
            }

            // Sem try em volta do pipeline: a excecao que o ErrorHandlingMiddleware relanca (resposta ja iniciada) ja e registrada la.
            await _next(context);
        }
    }
}
