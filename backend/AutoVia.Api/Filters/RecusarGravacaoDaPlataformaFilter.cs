using AutoVia.Communication.CustomExceptions;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Filters;
using System;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Api.Filters
{
    /// <summary>
    /// Recusa global de gravacao da equipe da plataforma (EquipeSuporteAutovia). Filtro de RECURSO (IAsyncResourceFilter): roda
    /// depois da autorizacao, porque a politica de cargo sai antes (quem nao tem o cargo recebe o 403 da politica, como hoje), e
    /// antes do model binding e da validacao do corpo, porque a recusa nao acessa o banco. Nega por padrao: vale para todo metodo
    /// que nao e GET, HEAD nem OPTIONS. Passam: acoes [AllowAnonymous] (qualquer pessoa as chama, sem token) e acoes com
    /// [PermiteGravacaoDaPlataforma]. Quem nao e da equipe segue como hoje. A recusa lanca AcessoNegadoException (403) e registra
    /// o operador, o metodo e a rota, sem dado pessoal.
    /// </summary>
    public sealed class RecusarGravacaoDaPlataformaFilter : IAsyncResourceFilter
    {
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public RecusarGravacaoDaPlataformaFilter(IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Deixa passar a leitura, a acao anonima e a acao marcada; recusa a gravacao da equipe com 403.</summary>
        public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            try
            {
                if (!DeveRecusar(context))
                {
                    await next();

                    return;
                }

                string metodo = context.HttpContext.Request.Method;
                string rota = context.HttpContext.Request.Path.Value ?? string.Empty;

                _logService.WriteInfo(string.Format(ConstantsMessage.LogGravacaoEquipeRecusada, _contextoEmpresa.IdFuncionario, metodo, rota), GetType().ToString());

                throw new AcessoNegadoException(ConstantsMessage.ErroEquipePlataformaSomenteConsulta);
            }
            catch (AcessoNegadoException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroInterno, GetType().ToString());
                throw;
            }
        }

        /// <summary>Verdadeiro quando a equipe pede uma gravacao que nao e anonima nem marcada com PermiteGravacaoDaPlataforma.</summary>
        private bool DeveRecusar(ResourceExecutingContext context)
        {
            if (!_contextoEmpresa.EquipeSuporteAutovia)
            {
                return false;
            }

            string metodo = context.HttpContext.Request.Method;
            bool ehLeitura = string.Equals(metodo, HttpMethods.Get, StringComparison.OrdinalIgnoreCase)
                || string.Equals(metodo, HttpMethods.Head, StringComparison.OrdinalIgnoreCase)
                || string.Equals(metodo, HttpMethods.Options, StringComparison.OrdinalIgnoreCase);

            if (ehLeitura)
            {
                return false;
            }

            bool anonima = context.ActionDescriptor.EndpointMetadata.OfType<AllowAnonymousAttribute>().Any();
            bool permitida = context.ActionDescriptor.EndpointMetadata.OfType<PermiteGravacaoDaPlataformaAttribute>().Any();

            return !anonima && !permitida;
        }
    }
}
