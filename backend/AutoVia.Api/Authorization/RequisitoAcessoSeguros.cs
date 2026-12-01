using Microsoft.AspNetCore.Authorization;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Requisito da politica AcessoSeguros (Z7, 30/11/2026): o funcionario precisa ter, na locadora do contexto, o cargo
    /// ADMINISTRATIVO, GESTOR_FROTA ou ADMINISTRADOR (lido do banco na validacao do token). Quem avalia e AutorizacaoAcessoSegurosHandler.
    /// </summary>
    public class RequisitoAcessoSeguros : IAuthorizationRequirement
    {
    }
}
