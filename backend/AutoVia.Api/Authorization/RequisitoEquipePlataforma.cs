using Microsoft.AspNetCore.Authorization;

namespace AutoVia.Api.Authorization
{
    /// <summary>
    /// Requisito da politica EquipePlataforma: o funcionario precisa ser da equipe da plataforma (EquipeSuporteAutovia), de
    /// qualquer cargo. Quem avalia e AutorizacaoEquipePlataformaHandler.
    /// </summary>
    public class RequisitoEquipePlataforma : IAuthorizationRequirement
    {
    }
}
