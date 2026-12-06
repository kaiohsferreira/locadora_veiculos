using AutoVia.Communication.Enums;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Avalia RequisitoOperadora lendo o IContextoEmpresa: concede quando a pessoa e da equipe da plataforma
    /// (EquipeSuporteAutovia: empresa operadora, tipo AUTOVIA) E o cargo e ADMINISTRADOR. Sem o tipo, um administrador
    /// da operadora com tipo LOCADORA nao alcanca a area da plataforma. Sem contexto de empresa, nega.
    /// </summary>
    public class AutorizacaoOperadoraHandler : AuthorizationHandler<RequisitoOperadora>
    {
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public AutorizacaoOperadoraHandler(IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Concede o requisito quando a pessoa e da equipe da plataforma (operadora e AUTOVIA) e o cargo e ADMINISTRADOR.</summary>
        protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, RequisitoOperadora requirement)
        {
            try
            {
                bool operadora = _contextoEmpresa.EquipeSuporteAutovia
                    && _contextoEmpresa.Cargo == CargoFuncionario.ADMINISTRADOR;

                if (operadora)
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
