namespace AutoVia.Communication.Enums
{
    /// <summary>
    /// Filtro de situacao da listagem de locadoras da plataforma (GET /api/plataforma/locadoras). Nao e persistido:
    /// vai na query como texto (TODAS, ATIVAS ou DESATIVADAS). DESATIVADAS = Empresa.Ativo falso (reversivel).
    /// </summary>
    public enum SituacaoLocadoraFiltro
    {
        TODAS,
        ATIVAS,
        DESATIVADAS
    }
}
