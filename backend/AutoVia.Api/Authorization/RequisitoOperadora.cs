using Microsoft.AspNetCore.Authorization;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Requisito da politica Operadora: o funcionario precisa ser da equipe da plataforma (empresa operadora e tipo AUTOVIA)
    /// e ter o cargo ADMINISTRADOR. Quem avalia e AutorizacaoOperadoraHandler.
    /// </summary>
    public class RequisitoOperadora : IAuthorizationRequirement
    {
    }
}
