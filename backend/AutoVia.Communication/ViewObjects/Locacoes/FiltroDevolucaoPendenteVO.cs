using AutoVia.Communication.ViewObjects.Utils;

namespace AutoVia.Communication.ViewObjects.Locacoes
{
    /// <summary>
    /// Filtro da lista de devolucoes pendentes (GET /api/locacoes, query string): status e paginacao. Validado por
    /// FiltroDevolucaoPendenteVOValidator. Status ausente ou vazio vale EM_ANDAMENTO (as em andamento, atrasadas inclusive).
    /// Na consulta da plataforma, idLocadora escolhe a locadora (ausente = todas).
    /// </summary>
    public class FiltroDevolucaoPendenteVO : FiltroPaginacaoVO, IFiltroPorLocadora
    {
        /// <summary>EM_ANDAMENTO (padrao) ou ATRASADA (so as que ja passaram da devolucao prevista efetiva).</summary>
        public string? Status { get; set; }

        /// <summary>Locadora escolhida pela equipe da plataforma (query idLocadora). Fora da consulta da plataforma nao e lida.</summary>
        public int? IdLocadora { get; set; }
    }
}
