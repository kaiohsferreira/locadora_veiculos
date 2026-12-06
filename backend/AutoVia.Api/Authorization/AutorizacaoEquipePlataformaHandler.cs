using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.AspNetCore.Authorization;
using System;
using System.Threading.Tasks;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Avalia RequisitoEquipePlataforma lendo o IContextoEmpresa: concede quando a pessoa e da equipe da plataforma
    /// (empresa operadora e tipo AUTOVIA), de qualquer cargo. Sem contexto de empresa, nega.
    /// </summary>
    public class AutorizacaoEquipePlataformaHandler : AuthorizationHandler<RequisitoEquipePlataforma>
    {
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly ILogService _logService;

        public AutorizacaoEquipePlataformaHandler(IContextoEmpresa contextoEmpresa, ILogService logService)
        {
            _contextoEmpresa = contextoEmpresa;
            _logService = logService;
        }

        /// <summary>Concede o requisito quando a pessoa e da equipe da plataforma, qualquer que seja o cargo.</summary>
        protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, RequisitoEquipePlataforma requirement)
        {
            try
            {
                if (_contextoEmpresa.EquipeSuporteAutovia)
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
