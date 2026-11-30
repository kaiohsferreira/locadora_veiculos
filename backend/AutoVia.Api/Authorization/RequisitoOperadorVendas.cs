using Microsoft.AspNetCore.Authorization;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Requisito da politica OperadorVendas (M1, 30/11/2026): o funcionario precisa ter, na locadora do contexto, o cargo
    /// VENDEDOR ou ADMINISTRADOR (lido do banco na validacao do token). Quem avalia e AutorizacaoOperadorVendasHandler.
    /// </summary>
    public class RequisitoOperadorVendas : IAuthorizationRequirement
    {
    }
}
