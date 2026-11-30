using AutoVia.Core.Regras;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Avalia RequisitoOperadorVendas lendo o IContextoEmpresa (empresa e cargo vindos do banco na validacao do token,
    /// nunca da claim). A decisao e de RegrasAcessoVenda.CargoPodeOperar: VENDEDOR ou ADMINISTRADOR de uma locadora do
    /// contexto passam; sem contexto ou com outro cargo, nega.
    /// </summary>
    public class AutorizacaoOperadorVendasHandler : AuthorizationHandler<RequisitoOperadorVendas>
    {
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public AutorizacaoOperadorVendasHandler(IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Concede o requisito quando o contexto tem locadora e o cargo e VENDEDOR ou ADMINISTRADOR.</summary>
        protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, RequisitoOperadorVendas requirement)
        {
            try
            {
                bool permitido = RegrasAcessoVenda.CargoPodeOperar(_contextoEmpresa.IdEmpresa, _contextoEmpresa.Cargo);

                if (permitido)
                {
                    context.Succeed(requirement);
                }

                return Task.CompletedTask;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroAutorizarPolitica, GetType().ToString());
                throw;
            }
        }
    }
}
