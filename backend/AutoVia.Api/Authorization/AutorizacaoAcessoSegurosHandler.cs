using AutoVia.Core.Regras;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Avalia RequisitoAcessoSeguros lendo o IContextoEmpresa (empresa e cargo vindos do banco na validacao do token,
    /// nunca da claim). A decisao e de RegrasAcessoSeguros.CargoPodeAcessar: ADMINISTRATIVO, GESTOR_FROTA ou ADMINISTRADOR de
    /// uma locadora do contexto passam; sem contexto ou com outro cargo, nega.
    /// </summary>
    public class AutorizacaoAcessoSegurosHandler : AuthorizationHandler<RequisitoAcessoSeguros>
    {
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public AutorizacaoAcessoSegurosHandler(IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Concede o requisito quando o contexto tem locadora e o cargo e ADMINISTRATIVO, GESTOR_FROTA ou ADMINISTRADOR.</summary>
        protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, RequisitoAcessoSeguros requirement)
        {
            try
            {
                bool permitido = RegrasAcessoSeguros.CargoPodeAcessar(_contextoEmpresa.IdEmpresa, _contextoEmpresa.Cargo);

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
