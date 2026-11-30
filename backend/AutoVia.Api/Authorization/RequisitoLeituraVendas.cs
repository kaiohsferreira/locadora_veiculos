using Microsoft.AspNetCore.Authorization;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Requisito da politica LeituraVendas (M1, 30/11/2026): o funcionario precisa ter, na locadora do contexto, o cargo
    /// VENDEDOR, ADMINISTRADOR ou FINANCEIRO (lido do banco na validacao do token). Quem avalia e AutorizacaoLeituraVendasHandler.
    /// </summary>
    public class RequisitoLeituraVendas : IAuthorizationRequirement
    {
    }
}
