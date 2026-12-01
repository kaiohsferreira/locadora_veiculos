namespace AutoVia.Communication.Enums
{
    /// <summary>
    /// Filtro de situacao da listagem de categorias da plataforma (GET /api/plataforma/categorias). Nao e persistido:
    /// vai na query como texto (TODAS, ATIVAS ou DESATIVADAS).
    /// </summary>
    public enum SituacaoCategoriaFiltro
    {
        TODAS,
        ATIVAS,
        DESATIVADAS
    }
}
