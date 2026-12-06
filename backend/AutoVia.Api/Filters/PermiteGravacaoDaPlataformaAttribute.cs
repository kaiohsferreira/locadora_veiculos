using System;

namespace AutoVia.Api.Filters
{
    /// <summary>
    /// Marca a acao (ou o controller inteiro) que a equipe da plataforma pode gravar. Sem esta marca, toda acao que nao e GET,
    /// HEAD nem OPTIONS recusa a equipe com 403 (RecusarGravacaoDaPlataformaFilter). Acoes [AllowAnonymous] passam sempre.
    /// </summary>
    [AttributeUsage(AttributeTargets.Method | AttributeTargets.Class, AllowMultiple = false, Inherited = true)]
    public sealed class PermiteGravacaoDaPlataformaAttribute : Attribute
    {
    }
}
