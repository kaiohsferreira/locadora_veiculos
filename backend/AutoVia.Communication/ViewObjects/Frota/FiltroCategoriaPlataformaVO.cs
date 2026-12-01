using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Utils;

namespace AutoVia.Communication.ViewObjects.Frota
{
    /// <summary>
    /// Filtro da listagem de categorias da plataforma (GET /api/plataforma/categorias): paginacao herdada mais a
    /// situacao (TODAS, ATIVAS ou DESATIVADAS; padrao TODAS). Validado por FiltroCategoriaPlataformaVOValidator.
    /// </summary>
    public class FiltroCategoriaPlataformaVO : FiltroPaginacaoVO
    {
        /// <summary>Situacao para filtrar: TODAS (padrao), ATIVAS ou DESATIVADAS.</summary>
        public SituacaoCategoriaFiltro Situacao { get; set; } = SituacaoCategoriaFiltro.TODAS;
    }
}
