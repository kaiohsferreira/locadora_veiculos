using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Http;
using Microsoft.Net.Http.Headers;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Middleware
{
    /// <summary>Aplica no-store tambem a recusas anteriores a action e a ProblemDetails.</summary>
    public sealed class CartaoRetiradaSemCacheMiddleware
    {
        private const string PrefixoRota = "/api/locacoes/retirada";
        private const string SufixoRota = "/cartao";
        private readonly RequestDelegate _next;
        private readonly ILogService _logService;

        public CartaoRetiradaSemCacheMiddleware(RequestDelegate next, ILogService logService)
        {
            _next = next;
            _logService = logService;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            try
            {
                if (HttpMethods.IsGet(context.Request.Method) &&
                    context.Request.Path.StartsWithSegments(PrefixoRota, StringComparison.OrdinalIgnoreCase) &&
                    context.Request.Path.Value != null && context.Request.Path.Value.TrimEnd('/').EndsWith(SufixoRota, StringComparison.OrdinalIgnoreCase))
                {
                    context.Response.OnStarting(() =>
                    {
                        context.Response.Headers[HeaderNames.CacheControl] = ConstantsValues.CacheControlSemArmazenamento;
                        return Task.CompletedTask;
                    });
                }
                await _next(context);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroCaucaoObterConfiguracaoCartao, GetType().ToString());
                throw;
            }
        }
    }
}
