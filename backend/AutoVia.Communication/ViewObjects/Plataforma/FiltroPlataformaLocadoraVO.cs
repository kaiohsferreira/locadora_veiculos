using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Utils;

namespace AutoVia.Communication.ViewObjects.Plataforma
{
    /// <summary>
    /// Filtro da listagem de locadoras da plataforma (GET /api/plataforma/locadoras): paginacao herdada, busca (nome, razao
    /// social ou digitos do CNPJ, ate 60 caracteres) e situacao (TODAS, ATIVAS ou DESATIVADAS; nulo vale TODAS).
    /// Validado por FiltroPlataformaLocadoraVOValidator.
    /// </summary>
    public class FiltroPlataformaLocadoraVO : FiltroPaginacaoVO
    {
        /// <summary>Texto da busca (opcional, ate 60 caracteres).</summary>
        public string? Busca { get; set; }

        /// <summary>Situacao para filtrar: TODAS, ATIVAS ou DESATIVADAS. Nulo vale TODAS.</summary>
        public SituacaoLocadoraFiltro? Situacao { get; set; }
    }
}
