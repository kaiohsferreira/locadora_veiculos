using System;

using AutoVia.Communication.ViewObjects.Utils;

namespace AutoVia.Communication.ViewObjects.PainelFinanceiro
{
    /// <summary>
    /// Filtro dos indicadores do painel financeiro (GET /api/painel/financeiro, query string): periodo de/ate em AAAA-MM-DD.
    /// Os dois ausentes valem o mes corrente; so um deles e 400. Validado por FiltroPainelFinanceiroVOValidator. O filtro de
    /// locadora (IdLocadora) e so da visao da equipe da plataforma; e o mesmo campo do filtro de CustoResultadoFrota.
    /// </summary>
    public class FiltroPainelFinanceiroVO : IFiltroPorLocadora
    {
        /// <summary>Data inicial do periodo (inclusive), AAAA-MM-DD. Opcional.</summary>
        public DateOnly? De { get; set; }

        /// <summary>Data final do periodo (inclusive), AAAA-MM-DD. Opcional.</summary>
        public DateOnly? Ate { get; set; }

        /// <summary>Locadora escolhida na visao da plataforma (equipe AutoVia). Ausente = todas; quem nao e da equipe recebe 403.</summary>
        public int? IdLocadora { get; set; }
    }
}
